function extractProjectRef(databaseUrl) {
  if (!databaseUrl) return null;

  const poolerMatch = databaseUrl.match(/postgres\.([a-z0-9]+):/i);
  if (poolerMatch) return poolerMatch[1];

  const directMatch = databaseUrl.match(/db\.([a-z0-9]+)\.supabase\.co/i);
  if (directMatch) return directMatch[1];

  return null;
}

export function getSupabaseConfig() {
  const url =
    process.env.SUPABASE_URL ||
    (() => {
      const projectRef = extractProjectRef(process.env.DATABASE_URL);
      if (!projectRef) return null;
      return `https://${projectRef}.supabase.co`;
    })();

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_BUCKET || 'KnowledgeVault';

  if (!url) {
    throw new Error(
      'Supabase URL not configured. Set SUPABASE_URL or a valid DATABASE_URL.'
    );
  }

  if (!serviceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is required for file storage. Add it to your .env file.'
    );
  }

  return { url, serviceRoleKey, bucket };
}
