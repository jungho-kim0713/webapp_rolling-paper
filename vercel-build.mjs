import { cp, mkdir, readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

await mkdir('public', { recursive: true });
for (const file of ['index.html', 'paper.js', 'paper.css', 'fonts']) {
  await cp(file, 'public/' + file, { recursive: true });
}

if (process.env.VERCEL_ENV === 'production') {
  const sql = neon(process.env.DATABASE_URL);
  const [schema] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = 'rolling_papers'::regclass
        AND conname = 'rolling_papers_page_fk' AND confupdtype = 'c'
    ) AS ready`;
  if (!schema.ready) {
    const migration = await readFile('migration.sql', 'utf8');
    const statements = migration.split(';').map(s => s.trim())
      .filter(s => s && s !== 'BEGIN' && s !== 'COMMIT');
    await sql.transaction(statements.map(statement => sql(statement, [])));
  }
  await sql`SELECT p.hero, p.diameter, p.outline, m.id, m.diameter, m.border_color, m.font, m.size, m.shape
    FROM rolling_pages p JOIN rolling_papers m USING (recipient) LIMIT 0`;
}
