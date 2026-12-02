/* (C)2025-2026 */
package com.robertforpresent.api.thumbnail.application.service;

import com.robertforpresent.api.catalog.domain.model.CanonicalGame;
import com.robertforpresent.api.catalog.domain.repository.CanonicalGameRepository;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicLong;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class ThumbnailService {

    @Value("${thumbnail.cache.directory:./data/thumbnails}")
    private String cacheDirectory;

    @Value("${thumbnail.cache.enabled:true}")
    private boolean cacheEnabled;

    private Path cachePath;

    private final CanonicalGameRepository gameRepository;
    private final HttpClient httpClient;
    private final Executor downloadExecutor;

    /** Game IDs with a download currently running (dedupes concurrent misses). */
    private final Set<UUID> inFlightDownloads = ConcurrentHashMap.newKeySet();

    /** Running total of cache size in bytes, maintained on write/evict (avoids walking the dir per stats call). */
    private final AtomicLong cacheSizeBytes = new AtomicLong();

    public ThumbnailService(
            CanonicalGameRepository gameRepository,
            HttpClient httpClient,
            @Qualifier("virtualThreadExecutor") Executor downloadExecutor) {
        this.gameRepository = gameRepository;
        this.httpClient = httpClient;
        this.downloadExecutor = downloadExecutor;
    }

    @PostConstruct
    public void init() throws IOException {
        if (cacheEnabled) {
            cachePath = Paths.get(cacheDirectory);
            if (!Files.exists(cachePath)) {
                Files.createDirectories(cachePath);
                log.info("Created thumbnail cache directory: {}", cachePath.toAbsolutePath());
            }
            cacheSizeBytes.set(computeCacheSize());
        }
    }

    /**
     * Returns the cached thumbnail if present. On a cache miss the download is triggered
     * asynchronously and {@link Optional#empty()} is returned immediately, so request threads
     * are never blocked on a slow CDN (the next request will find the file cached).
     */
    public Optional<byte[]> getThumbnail(UUID gameId) {
        if (!cacheEnabled) {
            return Optional.empty();
        }

        Path cachedFile = getCacheFilePath(gameId);

        if (Files.exists(cachedFile)) {
            return readFromCache(cachedFile);
        }

        if (inFlightDownloads.add(gameId)) {
            downloadExecutor.execute(() -> {
                try {
                    downloadAndCache(gameId, cachedFile);
                } finally {
                    inFlightDownloads.remove(gameId);
                }
            });
        }
        return Optional.empty();
    }

    public Optional<String> getContentType(UUID gameId) {
        Path cachedFile = getCacheFilePath(gameId);
        if (Files.exists(cachedFile)) {
            try {
                String contentType = Files.probeContentType(cachedFile);
                return Optional.of(contentType != null ? contentType : "image/jpeg");
            } catch (IOException e) {
                return Optional.of("image/jpeg");
            }
        }
        return Optional.of("image/jpeg");
    }

    private Path getCacheFilePath(UUID gameId) {
        return cachePath.resolve(gameId + ".jpg");
    }

    private Optional<byte[]> readFromCache(Path cachedFile) {
        try {
            log.debug("Serving cached thumbnail: {}", cachedFile.getFileName());
            return Optional.of(Files.readAllBytes(cachedFile));
        } catch (IOException e) {
            log.error("Failed to read cached thumbnail: {}", cachedFile, e);
            return Optional.empty();
        }
    }

    private Optional<byte[]> downloadAndCache(UUID gameId, Path cachedFile) {
        Optional<CanonicalGame> gameOpt = gameRepository.findById(gameId);
        if (gameOpt.isEmpty()) {
            log.warn("Game not found for thumbnail: {}", gameId);
            return Optional.empty();
        }

        CanonicalGame game = gameOpt.get();
        String thumbnailUrl = game.getThumbnailUrl();
        if (thumbnailUrl == null || thumbnailUrl.isBlank()) {
            log.warn("No thumbnail URL for game: {}", gameId);
            return Optional.empty();
        }

        // Fix URLs with missing scheme (e.g., "//images.igdb.com/...")
        if (thumbnailUrl.startsWith("//")) {
            thumbnailUrl = "https:" + thumbnailUrl;
        } else if (!thumbnailUrl.startsWith("http://") && !thumbnailUrl.startsWith("https://")) {
            log.warn("Invalid thumbnail URL scheme for game {}: {}", gameId, thumbnailUrl);
            return Optional.empty();
        }

        try {
            HttpRequest request =
                    HttpRequest.newBuilder()
                            .uri(URI.create(thumbnailUrl))
                            .timeout(Duration.ofSeconds(15))
                            .GET()
                            .build();

            HttpResponse<InputStream> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());

            if (response.statusCode() == 200) {
                byte[] imageData = response.body().readAllBytes();
                Files.write(cachedFile, imageData);
                cacheSizeBytes.addAndGet(imageData.length);
                log.debug(
                        "Cached thumbnail for game {} ({} bytes)",
                        game.getName(),
                        imageData.length);
                return Optional.of(imageData);
            } else {
                log.debug(
                        "Failed to download thumbnail for {}: HTTP {}",
                        game.getName(),
                        response.statusCode());
                return Optional.empty();
            }
        } catch (IOException | InterruptedException e) {
            log.error("Error downloading thumbnail for {}: {}", game.getName(), e.getMessage());
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            return Optional.empty();
        }
    }

    public boolean isCached(UUID gameId) {
        return Files.exists(getCacheFilePath(gameId));
    }

    public void evict(UUID gameId) {
        Path cachedFile = getCacheFilePath(gameId);
        try {
            long size = Files.exists(cachedFile) ? Files.size(cachedFile) : 0;
            Files.deleteIfExists(cachedFile);
            cacheSizeBytes.addAndGet(-size);
            log.debug("Evicted cached thumbnail: {}", gameId);
        } catch (IOException e) {
            log.error("Failed to evict cached thumbnail: {}", gameId, e);
        }
    }

    public long getCacheSize() {
        return cacheSizeBytes.get();
    }

    private long computeCacheSize() {
        try {
            return Files.walk(cachePath)
                    .filter(Files::isRegularFile)
                    .mapToLong(path -> {
                        try {
                            return Files.size(path);
                        } catch (IOException e) {
                            return 0;
                        }
                    })
                    .sum();
        } catch (IOException e) {
            return 0;
        }
    }
}
