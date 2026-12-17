import { InMemoryBucketAdapter } from "../adapters/in_memory_bucket_adapter.js";

export function inMemoryBucket(): InMemoryBucketAdapter {
  return new InMemoryBucketAdapter();
}
