import { CacheInterceptor, CacheKey, CacheTTL } from '@nestjs/cache-manager';
import { UseInterceptors, applyDecorators } from '@nestjs/common';

/**
 * Composite decorator for controller-level GET endpoint caching.
 *
 * Usage:
 *   @Cached('products-list', 30_000)  // cache for 30 seconds
 *   @Get()
 *   findAll() { ... }
 */
export function Cached(key: string, ttlMs: number): MethodDecorator {
  return applyDecorators(
    CacheKey(key),
    CacheTTL(ttlMs),
    UseInterceptors(CacheInterceptor),
  );
}
