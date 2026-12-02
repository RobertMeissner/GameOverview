/* (C)2026 */
package com.robertforpresent.api.config;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Shared virtual-thread executor for background I/O work (thumbnail downloads, batch enrichment).
 * Virtual threads are cheap, so blocking HTTP calls here don't tie up platform (request) threads.
 */
@Configuration
public class AsyncConfig {

    @Bean("virtualThreadExecutor")
    public Executor virtualThreadExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }
}
