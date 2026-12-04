import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    const body = req.body || {};
    const recipient = typeof body.recipient === 'string' ? body.recipient.trim() : '';
    const outlines = ['honey', 'cloud', 'heart', 'flower', 'star'];
    if (req.method === 'GET') {
      const pages = await sql`SELECT recipient, outline, hero, diameter FROM rolling_pages ORDER BY recipient`;
      const page = pages.find(p => p.recipient === req.query.recipient) || pages[0];
      const messages = page ? await sql`SELECT * FROM rolling_papers WHERE recipient = ${page.recipient} ORDER BY created_at, id` : [];
      return res.status(200).json({recipients: pages.map(p => p.recipient), recipient: page?.recipient, outline: page?.outline, diameter: page?.diameter, hero: page?.hero ? JSON.parse(page.hero) : null, messages});
    }
    if (req.method === 'PUT' && body.scope === 'hero') {
      const name = typeof body.sender === 'string' && body.sender.trim();
      if (!recipient || !name || typeof body.message !== 'string' || body.message.length > 30 ||
          !outlines.includes(body.outline) || ![18,20,22,24,26,28,30].includes(body.nameSize)) {
        return res.status(400).json({error:'이름과 메시지를 확인하세요.'});
      }
      const {message, shape, font, size, bg_color, border_style, border_color, nameSize, nameFont, nameColor, messageColor} = body;
      const hero = JSON.stringify({message, shape, font, size, bg_color, border_style, border_color, nameSize, nameFont, nameColor, messageColor});
      try {
        const [page] = await sql`UPDATE rolling_pages SET recipient = ${name}, hero = ${hero}, outline = ${body.outline}
          WHERE recipient = ${recipient} RETURNING recipient`;
        if (!page) return res.status(404).json({error:'페이지를 찾을 수 없습니다.'});
        return res.status(200).json(page);
      } catch (error) {
        if (error.code === '23505' || error.errcode === 1555) return res.status(409).json({error:'이미 있는 주인공 이름입니다.'});
        throw error;
      }
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const sender = typeof body.sender === 'string' && body.sender.trim();
      const message = typeof body.message === 'string' && body.message.trim();
      if (message.length > 300) return res.status(400).json({error:"300자까지 입력하세요."});
      if (!recipient || !sender || !message) return res.status(400).json({error:'빈칸을 모두 채워주세요.'});
      const size = Math.max(8, Math.min(22, Number(body.size) || 12));
      if (req.method === 'PUT') {
        if (body.id == null) return res.status(400).json({error:'카드를 선택하세요.'});
        const [updated] = await sql`UPDATE rolling_papers
          SET border_color = ${body.border_color || null}, sender = ${sender}, message = ${message}, border_style = ${body.border_style},
              bg_color = ${body.bg_color}, shape = ${body.shape || 'circle'}, font = ${body.font || ''}, size = ${size}
          WHERE id = ${body.id} AND recipient = ${recipient} RETURNING *`;
        if (!updated) return res.status(404).json({error:'카드를 찾을 수 없습니다.'});
        return res.status(200).json(updated);
      }
      const [, rows] = await sql.transaction([
        sql`INSERT INTO rolling_pages (recipient, outline) VALUES (${recipient}, ${outlines.includes(body.outline) ? body.outline : 'honey'}) ON CONFLICT (recipient) DO UPDATE SET outline = CASE WHEN ${outlines.includes(body.outline)} THEN excluded.outline ELSE rolling_pages.outline END`,
        sql`INSERT INTO rolling_papers (recipient,sender,message,border_style,bg_color,shape,font,size,border_color) VALUES
          (${recipient},${sender},${message},${body.border_style},${body.bg_color},${body.shape || 'circle'},${body.font || ''},${size},${body.border_color || null}) RETURNING *`
      ]);
      return res.status(201).json(rows[0]);
    }
    if (req.method === 'PATCH' && recipient && body.scope === 'resize') {
      const {diameter, id} = body;
      if (!Number.isInteger(diameter) || diameter < 96 || diameter > 480 || id === undefined) {
        return res.status(400).json({error:'카드 크기를 확인하세요.'});
      }
      const rows = id === null
        ? await sql`UPDATE rolling_pages SET diameter = ${diameter} WHERE recipient = ${recipient} RETURNING diameter`
        : await sql`UPDATE rolling_papers SET diameter = ${diameter} WHERE recipient = ${recipient} AND id = ${id} RETURNING diameter`;
      if (!rows.length) return res.status(404).json({error:'카드를 찾을 수 없습니다.'});
    } else if (req.method === 'PATCH' && recipient && outlines.includes(body.outline)) {
      await sql`UPDATE rolling_pages SET outline = ${body.outline} WHERE recipient = ${recipient}`;
    } else if (req.method === 'DELETE') {
      if (body.scope === 'card' && body.id != null && recipient) await sql`DELETE FROM rolling_papers WHERE id = ${body.id} AND recipient = ${recipient}`;
      else if (body.scope === 'page' && recipient) await sql`DELETE FROM rolling_pages WHERE recipient = ${recipient}`;
      else if (body.scope === 'all' && body.confirmation === '전체 삭제') await sql`DELETE FROM rolling_pages`;
      else return res.status(400).json({error:'삭제 대상을 확인하세요.'});
    } else return res.status(405).json({error:'지원하지 않는 요청입니다.'});
    return res.status(200).json({ok:true});
  } catch (error) {
    console.error(error);
    return res.status(500).json({error:'저장소에 연결하지 못했습니다.'});
  }
}
