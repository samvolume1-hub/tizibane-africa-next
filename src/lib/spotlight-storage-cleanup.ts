type SpotlightStorageRemove = (bucket: string, paths: string[]) => Promise<{ error: { message: string } | null }>;

/** Adapter boundary for deterministic tests of scoped Storage cleanup and retry behavior. */
export async function removeSpotlightStoragePaths(
  remove: SpotlightStorageRemove,
  bucket: string,
  paths: string[],
): Promise<{ message: string } | null> {
  if (!paths.length) return null;
  try {
    const { error } = await remove(bucket, paths);
    return error ? { message: error.message } : null;
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Storage removal failed unexpectedly" };
  }
}
