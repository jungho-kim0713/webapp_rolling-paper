const el = id => document.getElementById(id);
const shapes = {round:'둥근 사각형',circle:'동그라미',hex:'육각형',star:'별',heart:'하트',poop:'똥 모양'};
const layouts = {honey:'벌집 구조',cloud:'구름',heart:'하트',flower:'꽃',star:'별'};
const fonts = {nanumpenscript:'나눔손글씨 펜',nanumbrushscript:'나눔손글씨 붓',gaegu:'개구쟁이',dokdo:'독도',gamjaflower:'감자꽃',yeonsung:'연성',singleday:'싱글데이',dongle:'동글',poorstory:'가난한 서체',stylish:'스타일리시'};
function options(id, choices, value) {
  for (const [key,label] of Object.entries(choices)) el(id).add(new Option(label,key));
  el(id).value = value;
}
options('shape',shapes,'circle');
options('font',fonts,'nanumpenscript');
options('size',Object.fromEntries(Array.from({length:15},(_,i)=>[8+i,(8+i)+'px'+(i===4?' · 기본':'')])),'12');
for (const id of ['outline','draft-outline']) options(id,layouts,'honey');
function selectOutline(value) {
  el('outline').value = value || 'honey';
  el('outline').disabled = !currentRecipient;
}
function cardOptions() {
  return {shape:el('shape').value,font:el('font').value,size:Number(el('size').value),outline:el('draft-outline').value};
}
function sample() {
  el('sample').textContent = el('input-message').value || '함께해서 즐거웠어!';
  el('sample').style.fontFamily = el('font').value;
  el('sample').style.fontSize = el('size').value+'px';
}
el('message-form').addEventListener('input',sample);
sample();
async function change(method,body,next) {
  try {
    const response = await fetch('/api/messages',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if (!response.ok) throw Error();
  } catch { alert('변경 사항을 저장하지 못했어요.'); }
  await loadData(next);
}
el('outline').onchange = () => change('PATCH',{recipient:currentRecipient,outline:el('outline').value},currentRecipient);
const deleteDialog = el('delete-dialog');
const phrase = el('delete-phrase');
const confirmDelete = el('delete-confirm');
el('clear-all').onclick = () => {
  el('settings').open = false;
  phrase.value = '';
  confirmDelete.disabled = true;
  deleteDialog.showModal();
};
phrase.oninput = () => {
  confirmDelete.disabled = phrase.value !== '전체 삭제';
};
el('delete-cancel').onclick = () => deleteDialog.close();
confirmDelete.onclick = async () => {
  if (!deleteDialog.open || phrase.value !== '전체 삭제') return;
  const confirmation = phrase.value;
  confirmDelete.disabled = true;
  deleteDialog.close();
  el('clear-all').disabled = true;
  try {
    await change('DELETE', {scope:'all', confirmation}, '');
  } finally {
    el('clear-all').disabled = false;
  }
};
function removeButton(label,action) {
  const b = document.createElement('button');
  b.className = 'remove'; b.textContent = '×'; b.title = label; b.setAttribute('aria-label',label); b.onclick = action;
  return b;
}
function renderTabs(names,active) {
  const tabs = el('recipient-tabs'); tabs.replaceChildren();
  for (const name of names) {
    const wrap = document.createElement('div'); wrap.className = 'page-tab';
    const tab = document.createElement('button'); tab.className = name===active?'active':'';
    tab.textContent = '🎉 '+name; tab.onclick = () => loadData(name);
    wrap.append(tab,removeButton(name+' 페이지 삭제',()=>{
      if (confirm(name+' 페이지의 모든 카드도 함께 삭제됩니다. 삭제 하시겠습니까?')) change('DELETE',{scope:'page',recipient:name},currentRecipient);
    }));
    tabs.append(wrap);
  }
}
// Fill hexagonal grid cells from the center, weighting their distance by the outline.
function positions(count,layout) {
  const limit = Math.ceil(Math.sqrt(count+1)*2)+2;
  const cells = [];
  for (let q=-limit;q<=limit;q++) for(let r=-limit;r<=limit;r++) {
    if (!q && !r) continue;
    const x=q+r/2, y=r*Math.sqrt(3)/2, a=Math.atan2(y,x), d=Math.hypot(x,y);
    const radii = {cloud:1+.19*Math.cos(3*a)+.16*Math.cos(2*a),flower:1+.34*Math.cos(5*a+Math.PI/2),
      star:.68+.38*(1-Math.abs(((a+Math.PI*2.5)/(Math.PI*2)*5%1)*2-1))*2,
      heart:1+.22*Math.sin(a)-.52*Math.exp(-Math.pow((a+Math.PI/2)/.38,2))+.22*Math.cos(2*a)};
    const score=layout==='honey'?Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r)):d/radii[layout];
    cells.push({x:x*224,y:y*224,score,angle:(a+2*Math.PI)%(2*Math.PI)});
  }
  return cells.sort((a,b)=>a.score-b.score || a.angle-b.angle).slice(0,count);
}
const paths = {
  circle:'M50 3a47 47 0 1 1 0 94a47 47 0 1 1 0-94',
  round:'M22 4H78Q96 4 96 22V78Q96 96 78 96H22Q4 96 4 78V22Q4 4 22 4Z',
  hex:'M25 5H75L98 50 75 95H25L2 50Z',
  star:'M50 3L64 28 95 34 75 58 78 92 50 78 22 92 25 58 5 34 36 28Z',
  heart:'M50 92C35 80 3 58 3 32C3 5 35 1 50 22C65 1 97 5 97 32C97 58 65 80 50 92Z',
  poop:'M20 93C0 93 0 72 14 66C5 55 15 44 28 43C22 32 32 24 43 23C51 19 53 12 51 4C69 10 76 26 71 35C85 36 91 49 84 58C105 70 100 93 80 93Z'
};
function silhouette(msg) {
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 100 100'); svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',paths[msg.shape] || paths.circle);
  path.setAttribute('fill',/^#[0-9a-f]{6}$/i.test(msg.bg_color)?msg.bg_color:'#FEF08A');
  const strokes={'border-dashed-cute':'#ec4899','border-double-retro':'#4f46e5','border-neon-glow':'#10b981'};
  const stroke = /^#[0-9a-f]{6}$/i.test(msg.border_color) ? msg.border_color : strokes[msg.border_style] || '#f59e0b';
  path.setAttribute('stroke',stroke); path.setAttribute('stroke-width','2.5');
  if(msg.border_style==='border-dashed-cute') path.setAttribute('stroke-dasharray','4 2');
  if(msg.border_style==='border-neon-glow') svg.style.filter='drop-shadow(0 0 4px '+stroke+')';
  svg.append(path);
  if(msg.border_style==='border-double-retro') {const inner=path.cloneNode(); inner.setAttribute('transform','translate(3 3) scale(.94)');inner.setAttribute('fill','none'); inner.setAttribute('stroke-width','1');svg.append(inner);}
  return svg;
}
function setSide(box, side) {
  box.style.width = box.style.height = side + 'px';
}

function addGrip(box, id, recipient) {
  const grip = document.createElement('button');
  grip.className = 'resize-grip';
  grip.textContent = '+';
  grip.title = '드래그해서 크기 조절';
  grip.setAttribute('aria-label',grip.title);
  box.append(grip);
  box.tabIndex = 0;
  grip.ondblclick = event => event.stopPropagation();
  grip.onpointerdown = event => {
    if (event.button !== 0) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    const original = box.offsetWidth;
    const start = event.clientX + event.clientY;
    box.classList.add('resizing');
    grip.onpointermove = move => {
      const side = Math.round(original + move.clientX + move.clientY - start);
      setSide(box, Math.max(96,Math.min(480,side)));
    };
    grip.onlostpointercapture = async end => {
      grip.onpointermove = null;
      box.classList.remove('resizing');
      if (end.pointerId !== event.pointerId || !grip.isConnected) return;
      const diameter = box.offsetWidth;
      if (diameter === original) return;
      grip.disabled = true;
      try {
        const res = await fetch('/api/messages',{method:'PATCH',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({scope:'resize',recipient,id,diameter})});
        if (!res.ok) throw Error();
      } catch {
        setSide(box,original);
        alert('크기 변경을 저장하지 못했어요.');
      } finally {
        grip.disabled = false;
        if (currentRecipient === recipient) await loadData(recipient);
      }
    };
    grip.onpointercancel = () => setSide(box,original);
  };
}
function renderCanvas(name,messages) {
  el('current-recipient-name').textContent=name; el('message-count').textContent=messages.length+'개의 마음';
  const container=el('bubbles-container');container.replaceChildren();
  const points=positions(messages.length,el('outline').value);
  const largest = messages.reduce((max,m)=>Math.max(max,Number(m.diameter)||154),badge.offsetWidth);
  const spacing = Math.max(224,largest*1.16+18);
  for (const point of points) {
    point.x *= spacing/224;
    point.y *= spacing/224;
  }
  const margin = largest/2+24;
  const halfX=points.reduce((v,p)=>Math.max(v,Math.abs(p.x)+margin),Math.min(475,innerWidth/2-16));
  const halfY=points.reduce((v,p)=>Math.max(v,Math.abs(p.y)+margin),300);
  el('canvas-area').style.width=halfX*2+'px';el('canvas-area').style.height=halfY*2+'px';
  messages.forEach((msg,i)=>{
    const box=document.createElement('article');box.className='paper-bubble';
    box.style.left=halfX+points[i].x+'px';box.style.top=halfY+points[i].y+'px';
    const copy=document.createElement('div');copy.className='card-copy';
    const p=document.createElement('p');p.textContent=msg.message;
    if(Object.hasOwn(fonts,msg.font)) copy.style.fontFamily=msg.font;
    copy.style.fontSize=(Number(msg.size)||12)+'px';
    const sender=document.createElement('small');sender.textContent='From. '+msg.sender;copy.append(p,sender);
    box.append(silhouette(msg),copy,removeButton('카드 삭제',()=>{
      if(confirm('이 카드만 삭제 하시겠습니까?')) change('DELETE',{scope:'card',id:msg.id,recipient:name},name);
    }));
    box.title = '더블클릭으로 카드 수정';
    box.ondblclick = event => {
      if (!event.target.closest('button')) openModal(msg);
    };
    box.onkeydown = event => {
      if (event.target === box && event.key === 'Enter') openModal(msg);
    };
    box.tabIndex=0;box.onclick=e=>{if(!e.target.closest('button')) box.focus();};container.append(box);
    setSide(box,Number(msg.diameter)||154);
    addGrip(box,msg.id,name);
  });
}

const borderPanel = el('rgb-picker').cloneNode(true);
borderPanel.id = 'border-rgb-picker';
borderPanel.querySelectorAll('[id]').forEach(node => node.id = 'border-' + node.id);
borderPanel.querySelector('summary').firstChild.textContent = '테두리 색상 · RGB ';
el('hero-options').before(borderPanel);
function createPicker(prefix) {
  const fieldById = id => el(prefix + id);
  const channels = ['red', 'green', 'blue'].map(fieldById);
  const plane = fieldById('color-plane');
  const ctx = plane.getContext('2d');
  const pixels = ctx.createImageData(256, 256);
  const presets = prefix ? [] : document.querySelectorAll('input[name="bg_color"]');
  function channelValue(field) {
    return Math.max(0, Math.min(255, Math.round(Number(field.value))));
  }
  function selectedColor() {
    return '#' + channels.map(field => channelValue(field).toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function setColor(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = '#FEF08A';
    channels.forEach((field,i) => field.value = parseInt(hex.slice(1+2*i,3+2*i),16));
    drawColor();
  }
  function axes() {
    return [0,1,2].filter(i => i !== Number(fieldById('fixed-channel').value));
  }
  let lastPlane;
  function drawColor() {
    const color = selectedColor();
    const rgb = channels.map(channelValue);
    const fixed = Number(fieldById('fixed-channel').value);
    const [x,y] = axes();
    for (const preset of presets) preset.checked = preset.value === color;
    fieldById('hex-color').textContent = color;
    fieldById('hex-color').style.borderColor = color;
    if (prefix) el('sample').style.border = '3px solid ' + color;
    else {
    el('sample').style.backgroundColor = color;
    el('sample').style.color = rgb[0]*.299+rgb[1]*.587+rgb[2]*.114 < 130 ? 'white' : '#172033';
    }
    fieldById('fixed-value').value = rgb[fixed];
    fieldById('plane-label').textContent = '가로 → '+ 'RGB'[x] + ' · 세로 ↑ '+ 'RGB'[y] + ' (0~255)';
    const key = fixed + ':' + rgb[fixed];
    if (lastPlane !== key) {
      for (let i=0; i<65536; i++) {
        pixels.data[i*4+fixed] = rgb[fixed];
        pixels.data[i*4+x] = i%256;
        pixels.data[i*4+y] = 255-Math.floor(i/256);
        pixels.data[i*4+3] = 255;
      }
      lastPlane = key;
    }
    ctx.putImageData(pixels,0,0);
    ctx.beginPath();
    ctx.arc(rgb[x],255-rgb[y],6,0,Math.PI*2);
    ctx.strokeStyle = 'black'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke();
  }
  function pickColor(event) {
    const rect = plane.getBoundingClientRect();
    const [x,y] = axes();
    channels[x].value = Math.round(255*Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width)));
    channels[y].value = Math.round(255*Math.min(1,Math.max(0,(rect.bottom-event.clientY)/rect.height)));
    drawColor();
  }
  plane.onpointerdown = event => {
    plane.setPointerCapture(event.pointerId);
    pickColor(event);
  };
  plane.onpointermove = event => {
    if (plane.hasPointerCapture(event.pointerId)) pickColor(event);
  };
  for (const field of channels) {
    field.oninput = drawColor;
    field.onchange = () => { field.value = channelValue(field); drawColor(); };
  }
  fieldById('fixed-channel').onchange = drawColor;
  fieldById('fixed-value').oninput = event => {
    channels[Number(fieldById('fixed-channel').value)].value = event.target.value;
    drawColor();
  };
  for (const preset of presets) preset.onchange = () => setColor(preset.value);
  setColor(prefix ? '#F59E0B' : '#FEF08A');


  return {selectedColor, setColor, drawColor};
}
const {selectedColor, setColor, drawColor} = createPicker('');
const borderPicker = createPicker('border-');
function drawLines(ctx, text, family, size, width, height, offset = 0) {
  let lines;
  do {
    ctx.font = size + 'px ' + family;
    lines = [''];
    for (const char of text) {
      if (char === '\n' || ctx.measureText(lines.at(-1) + char).width > width) lines.push('');
      if (char !== '\n') lines[lines.length - 1] += char;
    }
    if (lines.length * size * 1.2 <= height || size <= 1) break;
    size -= 0.5;
  } while (true);
  lines.forEach((line, i) => ctx.fillText(line, 0, offset + (i - (lines.length - 1) / 2) * size * 1.2));
}

async function pageImage() {
  await document.fonts.ready;
  const area = el('canvas-area');
  const canvas = document.createElement('canvas');
  const width = area.offsetWidth, height = area.offsetHeight;
  const scale = Math.min(3, 8192 / Math.max(width,height), Math.sqrt(32000000 / (width*height)));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d');
  pen.scale(scale,scale);
  pen.fillStyle = '#f8fafc';
  pen.fillRect(0,0,width,height);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.save();
  pen.translate(width/2,height/2);
  const diameter = badge.offsetWidth;
  if (heroData) {
    const icon = new Image();
    icon.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(el('center-badge').querySelector('svg')));
    await icon.decode();
    pen.drawImage(icon,-diameter/2,-diameter/2,diameter,diameter);
    pen.fillStyle = heroData.nameColor;
    drawLines(pen,currentRecipient,el('current-recipient-name').style.fontFamily,heroData.nameSize,diameter*.65,diameter*.2,heroData.message ? -diameter*.17 : 0);
    pen.fillStyle = heroData.messageColor;
    drawLines(pen,heroData.message,el('hero-message').style.fontFamily,heroData.size,diameter*.68,diameter*.35,diameter*.11);
  } else {
  const gradient = pen.createLinearGradient(-80,-80,80,80);
  gradient.addColorStop(0,'#4f46e5');
  gradient.addColorStop(1,'#9333ea');
  pen.fillStyle = gradient;
  pen.beginPath();
  pen.arc(0,0,diameter/2-2,0,2*Math.PI);
  pen.fill();
  pen.fillStyle = 'white';
  pen.font = '12px sans-serif';
  pen.fillText('TO. 주인공',0,-diameter*.2);

  drawLines(pen,currentRecipient,'sans-serif',24,diameter*.78,diameter*.26);
  }
  pen.restore();
  pen.save();
  pen.translate(width/2,height/2 + diameter*.45);
  pen.font = 'bold 11px sans-serif';
  const count = el('message-count').textContent;
  const labelWidth = pen.measureText(count).width + 20;
  pen.fillStyle = '#312e81';
  pen.beginPath();
  pen.roundRect(-labelWidth/2,-11,labelWidth,22,11);
  pen.fill();
  pen.fillStyle = 'white';
  pen.fillText(count,0,0);
  pen.restore();
  const cards = Array.from(area.querySelectorAll('.paper-bubble'), box => ({
    side: box.offsetWidth, x: parseFloat(box.style.left), y: parseFloat(box.style.top),
    svg: new XMLSerializer().serializeToString(box.querySelector('svg')),
    text: box.querySelector('p').textContent, sender: box.querySelector('small').textContent,
    family: getComputedStyle(box.querySelector('p')).fontFamily,
    size: parseFloat(getComputedStyle(box.querySelector('p')).fontSize)
  }));
  await document.fonts.ready;
  for (const card of cards) {
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(card.svg);
    await image.decode();
    pen.save();
    pen.translate(card.x,card.y);
    pen.drawImage(image,-card.side/2,-card.side/2,card.side,card.side);
    pen.fillStyle = '#172033';
    drawLines(pen,card.text,card.family,card.size,card.side*.64,card.side*.44,-card.side*.07);
    drawLines(pen,card.sender,card.family,card.size*.83,card.side*.6,card.side*.13,card.side*.22);
    pen.restore();
  }
  return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG'))));
}

async function outputPage(printing) {
  el('settings').open = false;
  if (!currentRecipient) return alert('먼저 롤링 페이퍼를 작성해 주세요.');
  const filename = currentRecipient + ' 롤링 페이퍼.png';
  let url;
  try {
    url = URL.createObjectURL(await pageImage());
    if (printing) {
      const sheet = new Image();
      sheet.id = 'print-sheet';
      sheet.src = url;
      await sheet.decode();
      document.body.append(sheet);
      try { window.print(); } finally { sheet.remove(); }
    } else {
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      link.click();
    }
  } catch (error) {
    console.error(error);
    alert('페이지 이미지를 만들지 못했어요.');
  } finally {
    if (url) setTimeout(() => URL.revokeObjectURL(url),60000);
  }
}
el('print-page').onclick = () => outputPage(true);
el('save-page').onclick = () => outputPage(false);

const borderDefaults = {'border-solid-gold':'#F59E0B','border-dashed-cute':'#EC4899','border-double-retro':'#4F46E5','border-neon-glow':'#10B981'};
for (const radio of document.querySelectorAll('[name="border_style"]')) {
  radio.onchange = () => borderPicker.setColor(borderDefaults[radio.value]);
}
const badge = el('center-badge');
const heroMessage = document.createElement('p');
heroMessage.id = 'hero-message';
el('message-count').before(heroMessage);
options('name-font',{'':'기본 글씨체',...fonts},'');
options('name-size',Object.fromEntries([18,20,22,24,26,28,30].map(n=>[n,n+'px'])),'24');
let heroData = null;
badge.title = '더블클릭으로 주인공 수정';
badge.onclick = event => { if (!event.target.closest('button')) badge.focus({preventScroll:true}); };
badge.ondblclick = () => {
  if (!currentRecipient) return;
  openModal({
    id:'hero', isHero:true, recipient:currentRecipient, sender:currentRecipient,
    message:'', shape:'circle', size:12, font:'', bg_color:'#6544E9',
    border_style:'border-solid-gold', border_color:'#FFFFFF',
    nameSize:24, nameFont:'', nameColor:'#FFFFFF', messageColor:'#FFFFFF',
    ...heroData
  });
};
function renderHero(data, diameter) {
  heroData = data;
  badge.querySelector('svg')?.remove();
  badge.classList.toggle('custom-hero',!!data);
  const name = el('current-recipient-name');
  name.removeAttribute('style');
  heroMessage.textContent = data?.message || '';
  badge.querySelector('.resize-grip')?.remove();
  setSide(badge,Number(diameter)||176);
  if (currentRecipient) addGrip(badge,null,currentRecipient);
  if (!data) return;
  badge.prepend(silhouette(data));
  name.style.fontFamily = fonts[data.nameFont] ? data.nameFont : 'Jua, sans-serif';
  name.style.fontSize = data.nameSize+'px';
  name.style.color = data.nameColor;
  heroMessage.style.fontFamily = fonts[data.font] ? data.font : 'sans-serif';
  heroMessage.style.fontSize = data.size+'px';
  heroMessage.style.color = data.messageColor;

}
function configureEditor(card) {
  const hero = !!card?.isHero;
  el('hero-options').hidden = !hero;
  el('input-recipient').parentElement.hidden = hero;
  const message = el('input-message');
  message.required = !hero;
  message.maxLength = hero ? 30 : 300;
  message.previousElementSibling.textContent = hero ? '메시지 내용 (30자 이내)' : '메시지 내용 (300자 이내)';
  message.placeholder = hero ? '얘들아 그동안 고마웠어!' : '친구에게 따뜻한 한마디를 남겨줘!';
  if (card) borderPicker.setColor(card.border_color || borderDefaults[card.border_style] || '#F59E0B');
  if (hero) {
    el('name-size').value = card.nameSize;
    el('name-font').value = card.nameFont;
    el('name-color').value = card.nameColor;
    el('message-color').value = card.messageColor;
  }
}
function heroOptions() {
  if (el('hero-options').hidden) return {};
  return {scope:'hero',nameSize:Number(el('name-size').value),nameFont:el('name-font').value,
    nameColor:el('name-color').value,messageColor:el('message-color').value};
}
