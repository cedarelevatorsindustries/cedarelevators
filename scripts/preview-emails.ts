import fs from 'fs'
import path from 'path'
import { getAllEmailTemplatePreviews } from '../src/lib/email/templates'

const OUT_DIR = path.join(process.cwd(), '.tmp', 'email-previews')
const PUBLIC_DIR = path.join(process.cwd(), 'public')

function toLocalFileAssetHtml(html: string): string {
  // Rewrite local localhost/site image URLs for /email/* to relative paths from .tmp/email-previews/
  const relPublic = path.relative(OUT_DIR, PUBLIC_DIR).replace(/\\/g, '/')
  return html
    .replace(/https?:\/\/localhost:\d+\/email\//g, `${relPublic}/email/`)
    .replace(/https?:\/\/cedarelevators\.in\/email\//g, `${relPublic}/email/`)
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const previews = getAllEmailTemplatePreviews()

  const itemsJson = previews.map((p) => {
    const fileName = `${p.id}.html`
    const localHtml = toLocalFileAssetHtml(p.rendered.html)
    fs.writeFileSync(path.join(OUT_DIR, fileName), localHtml, 'utf8')
    fs.writeFileSync(path.join(OUT_DIR, `${p.id}.txt`), p.rendered.text, 'utf8')

    return {
      id: p.id,
      name: p.name,
      category: p.category,
      triggerSummary: p.triggerSummary,
      subject: p.rendered.subject,
      preheader: p.rendered.preheader,
      fileName,
      text: p.rendered.text,
    }
  })

  const families = ['Security & OTP', 'Action & Confirmation', 'Commercial Documents']
  const sidebarHtml = families
    .map((family) => {
      const group = itemsJson.filter((i) => i.category === family)
      if (!group.length) return ''
      const buttons = group
        .map(
          (item) => `
          <button class="nav-btn" data-id="${item.id}" onclick="selectTemplate('${item.id}')">
            <div class="nav-title">${item.name}</div>
            <div class="nav-sub">${item.triggerSummary}</div>
          </button>`
        )
        .join('')
      return `<div class="family-group"><div class="family-label">${family}</div>${buttons}</div>`
    })
    .join('')

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cedar Elevators — Local Email Preview Gallery</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #F5F5F2; color: #202124; }
    .topbar { display: flex; align-items: center; justify-content: space-between; padding: 14px 24px; background: #17191D; color: #fff; border-bottom: 2px solid #E85A24; }
    .topbar h1 { margin: 0; font-size: 15px; letter-spacing: 0.4px; }
    .badge { background: #FFF0E8; color: #D14D1B; font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 999px; margin-left: 10px; }
    .controls { display: flex; gap: 8px; }
    .ctrl-btn { background: #2A2D34; color: #fff; border: 1px solid #3D414A; border-radius: 6px; padding: 6px 12px; font-size: 12px; cursor: pointer; }
    .ctrl-btn.active { background: #E85A24; border-color: #E85A24; font-weight: 700; }
    .layout { display: grid; grid-template-columns: 320px 1fr; height: calc(100vh - 53px); }
    .sidebar { background: #fff; border-right: 1px solid #E8E7E3; padding: 16px; overflow-y: auto; }
    .family-group { margin-bottom: 18px; }
    .family-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #666; margin: 0 0 8px 4px; }
    .nav-btn { width: 100%; text-align: left; background: #FAF9F6; border: 1px solid #E8E7E3; border-radius: 8px; padding: 10px 12px; margin-bottom: 6px; cursor: pointer; }
    .nav-btn:hover { background: #fff; border-color: #D6D4CE; }
    .nav-btn.active { background: #FFF0E8; border-color: #E85A24; }
    .nav-title { font-size: 12.5px; font-weight: 700; color: #17191D; }
    .nav-sub { font-size: 11px; color: #666; margin-top: 3px; }
    .stage { padding: 20px 24px; overflow-y: auto; display: flex; flex-direction: column; align-items: center; }
    .meta { width: 100%; max-width: 680px; background: #fff; border: 1px solid #E8E7E3; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 12px; line-height: 1.6; }
    iframe { border: 1px solid #E8E7E3; border-radius: 8px; background: #fff; height: 760px; transition: width 0.2s ease; }
    pre { width: 100%; max-width: 680px; background: #fff; border: 1px solid #E8E7E3; border-radius: 8px; padding: 16px; font-size: 12px; white-space: pre-wrap; line-height: 1.5; display: none; }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <strong style="font-size:14px;">CEDAR ELEVATORS — Local Email Preview</strong>
      <span class="badge">OFFLINE GALLERY</span>
    </div>
    <div class="controls">
      <button class="ctrl-btn active" id="btn-desktop" onclick="setViewport('desktop')">Desktop (640px)</button>
      <button class="ctrl-btn" id="btn-mobile" onclick="setViewport('mobile')">Mobile (375px)</button>
      <button class="ctrl-btn" id="btn-text" onclick="toggleText()">Plain Text</button>
    </div>
  </div>
  <div class="layout">
    <aside class="sidebar">${sidebarHtml}</aside>
    <main class="stage">
      <div class="meta" id="meta"></div>
      <iframe id="preview-frame" style="width:640px;"></iframe>
      <pre id="text-view"></pre>
    </main>
  </div>
  <script>
    const ITEMS = ${JSON.stringify(itemsJson)};
    let currentId = ITEMS[0].id;
    let showText = false;

    function selectTemplate(id) {
      currentId = id;
      const item = ITEMS.find(i => i.id === id) || ITEMS[0];
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.id === item.id));
      document.getElementById('meta').innerHTML =
        '<div><strong>Template ID:</strong> ' + item.id + '</div>' +
        '<div><strong>Subject:</strong> ' + item.subject + '</div>' +
        '<div><strong>Preheader:</strong> ' + item.preheader + '</div>';
      document.getElementById('preview-frame').src = item.fileName;
      document.getElementById('text-view').textContent = item.text;
    }

    function setViewport(mode) {
      showText = false;
      document.getElementById('preview-frame').style.display = 'block';
      document.getElementById('text-view').style.display = 'none';
      document.getElementById('preview-frame').style.width = mode === 'mobile' ? '375px' : '640px';
      document.getElementById('btn-desktop').classList.toggle('active', mode === 'desktop');
      document.getElementById('btn-mobile').classList.toggle('active', mode === 'mobile');
      document.getElementById('btn-text').classList.remove('active');
    }

    function toggleText() {
      showText = !showText;
      document.getElementById('preview-frame').style.display = showText ? 'none' : 'block';
      document.getElementById('text-view').style.display = showText ? 'block' : 'none';
      document.getElementById('btn-text').classList.toggle('active', showText);
    }

    selectTemplate(currentId);
  </script>
</body>
</html>`

  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), indexHtml, 'utf8')
  console.log(`Generated ${previews.length} email previews in ${OUT_DIR}`)
  console.log(`Open: ${path.join(OUT_DIR, 'index.html')}`)
}

main()
