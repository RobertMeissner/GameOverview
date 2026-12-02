export interface Game {
  id: string;
  name: string;
  rating: number;
  thumbnailUrl: string;
  thumbnailProxyUrl?: string; // /api/thumbnails/{id} fallback when the CDN URL fails
}
