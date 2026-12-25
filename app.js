(() => {
  const state = {
    tab: 'offsets',
    selected: null,
    search: '',
    memberFilter: '',
    showInherited: false,
    classes: new Map(),
    structs: new Map(),
    enums: new Map(),
    functions: new Map(),
    classNames: [],
    structNames: [],
    enumNames: [],
    funcClassNames: [],
    loaded: false,
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = (n) => '0x' + Number(n >>> 0).toString(16).toUpperCase();
  const baseUrl = () => {
    const u = new URL(window.location.href);
    u.hash = '';
    u.search = '';
    return u.href.replace(/index\.html$/i, '');
  };

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 1400);
  }

  function copyText(text, label = 'Copied') {
    navigator.clipboard.writeText(text).then(() => toast(label)).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(label);
    });
  }

  function parseObjectMap(rawList, targetMap) {
    for (const entry of rawList) {
      const name = Object.keys(entry)[0];
      const arr = entry[name];
      let inherits = [];
      let size = 0;
      const members = [];
      for (const item of arr) {
        if (item.__InheritInfo) inherits = item.__InheritInfo;
        else if (item.__MDKClassSize !== undefined) size = item.__MDKClassSize;
        else {
          const propName = Object.keys(item)[0];
          const v = item[propName];
          members.push({
            name: propName,
            type: v[0],
            offset: v[1],
            size: v[2],
            arrayDim: v[3] || 1,
            bitIndex: v.length >= 5 ? v[4] : null,
          });
        }
      }
      targetMap.set(name, { name, inherits, size, members });
    }
  }

  function parseEnums(rawList) {
    for (const entry of rawList) {
      const name = Object.keys(entry)[0];
      const [vals, underlying] = entry[name];
      const values = vals.map((o) => {
        const k = Object.keys(o)[0];
        return { key: k, val: o[k] };
      });
      state.enums.set(name, { name, underlying: underlying || 'uint8', values });
    }
  }

  function parseFunctions(rawList) {
    for (const entry of rawList) {
      const cls = Object.keys(entry)[0];
      const list = entry[cls].map((o) => {
        const fnName = Object.keys(o)[0];
        const [ret, params, rva, flags] = o[fnName];
        return { name: fnName, ret, params: params || [], rva: rva || 0, flags: flags || '' };
      });
      state.functions.set(cls, list);
    }
  }

  function formatTypeHtml(t) {
    if (!t || !Array.isArray(t)) return '<span class="t-prim">void</span>';
    const [name, kind, ptr, sub] = t;
    let cls = 't-prim';
    let dataAttr = '';
    if (kind === 'C' && state.classes.has(name)) {
      cls = 't-class';
      dataAttr = ` data-jump="classes:${esc(name)}"`;
    } else if (kind === 'S' && state.structs.has(name)) {
      cls = 't-struct';
      dataAttr = ` data-jump="structs:${esc(name)}"`;
    } else if (kind === 'E' && state.enums.has(name)) {
      cls = 't-enum';
      dataAttr = ` data-jump="enums:${esc(name)}"`;
    }
    let out = `<span class="${cls}"${dataAttr}>${esc(name)}</span>`;
    if (sub && sub.length > 0) out += '&lt;' + sub.map(formatTypeHtml).join(', ') + '&gt;';
    if (ptr) out += esc(ptr);
    return out;
  }

  function formatTypePlain(t) {
    if (!t || !Array.isArray(t)) return 'void';
    const [name, , ptr, sub] = t;
    let out = name;
    if (sub && sub.length > 0) out += '<' + sub.map(formatTypePlain).join(', ') + '>';
    if (ptr) out += ptr;
    return out;
  }

  function syncHash() {
    let h = '#offsets';
    if (state.tab === 'classes' && state.selected) h = `#class/${encodeURIComponent(state.selected)}`;
    else if (state.tab === 'structs' && state.selected) h = `#struct/${encodeURIComponent(state.selected)}`;
    else if (state.tab === 'enums' && state.selected) h = `#enum/${encodeURIComponent(state.selected)}`;
    else if (state.tab === 'functions' && state.selected) h = `#func/${encodeURIComponent(state.selected)}`;
    else if (state.tab === 'propsearch') h = state.memberFilter ? `#search/${encodeURIComponent(state.memberFilter)}` : '#search';
    if (window.location.hash !== h) history.replaceState(null, '', h);
  }

  function applyHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw || raw === 'offsets') return switchTab('offsets', null, false);
    const [kind, ...rest] = raw.split('/');
    const target = decodeURIComponent(rest.join('/'));
    if (kind === 'class' && state.classes.has(target)) return switchTab('classes', target, false);
    if (kind === 'struct' && state.structs.has(target)) return switchTab('structs', target, false);
    if (kind === 'enum' && state.enums.has(target)) return switchTab('enums', target, false);
    if (kind === 'func' && state.functions.has(target)) return switchTab('functions', target, false);
    if (kind === 'search') {
      state.memberFilter = target || '';
      return switchTab('propsearch', null, false);
    }
    switchTab('offsets', null, false);
  }

  function getActiveList() {
    const q = state.search.trim().toLowerCase();
    let src = [];
    if (state.tab === 'classes') src = state.classNames;
    else if (state.tab === 'structs') src = state.structNames;
    else if (state.tab === 'enums') src = state.enumNames;
    else if (state.tab === 'functions') src = state.funcClassNames;
    return q ? src.filter((n) => n.toLowerCase().includes(q)) : src;
  }

  function renderSidebar() {
    const sb = $('sidebar');
    if (state.tab === 'offsets' || state.tab === 'propsearch') {
      sb.classList.add('hidden');
      return;
    }
    sb.classList.remove('hidden');

    const items = getActiveList();
    $('sidebar-meta').textContent = `${items.length.toLocaleString()} items` + (items.length > 400 ? ' (top 400)' : '');
    const slice = items.slice(0, 400);

    let html = '';
    for (const name of slice) {
      const active = state.selected === name ? ' active' : '';
      let sub = '';
      if (state.tab === 'classes') sub = hex(state.classes.get(name).size);
      else if (state.tab === 'structs') sub = hex(state.structs.get(name).size);
      else if (state.tab === 'enums') sub = state.enums.get(name).values.length;
      else if (state.tab === 'functions') sub = state.functions.get(name).length;
      html += `<div class="list-item${active}" data-select="${esc(name)}"><span class="item-name">${esc(name)}</span><span class="item-sub">${sub}</span></div>`;
    }
    $('item-list').innerHTML = html;
  }

  function renderOffsetsPage() {
    const globalRows = [
      ['GWorld', '0x951B9D0', 'UWorld**'],
      ['GObjects', '0x93E0A40', 'FChunkedFixedUObjectArray (FUObjectItem = 0x18)'],
      ['GNames', '0x93C3F00', 'FNamePool'],
      ['ProcessEvent', '0x376B220', 'UObject::ProcessEvent (idx 0x43)'],
      ['FName::AppendString', '0x355E530', 'FName::AppendString'],
      ['CameraCaseSelector', '0x92359E4', 'uint8 selector (0..5)'],
    ];

    const nonReflectedRows = [
      ['USceneComponent::ComponentToWorld', '0x1C0', 'FTransform'],
      ['USkeletalMeshComponent::BoneArray', '0x488', 'TArray<FTransform> (BoneCache @ 0x498)'],
      ['ULevel::ActorsArray / ActorCount', '0x98 / 0xA0', 'TArray<AActor*>'],
      ['UPrimitiveComponent::LastSubmitTime', '0x2A8', 'float'],
      ['UPrimitiveComponent::LastRenderTimeOnScreen', '0x2B0', 'float'],
      ['USkinnedMeshComponent::bRecentlyRendered', '0x5DF (bit 6)', 'mask 0x40'],
      ['APlayerCameraManager::CameraCachePrivate.POV', '0x1AB0', '0x1AA0 + 0x10 (encrypted in-game)'],
      ['AFortPlayerController::DamageNumbersActor', '0x14C8', 'LiveComponents @ 0x420 (stride 0x18)'],
    ];

    const cameraDecryptCode = `// Retrac 14.60 6-Case Decryption (sub_141C4FE80)
// Case 3 (0x071D3C28) & Case 4 (0x03A2B834) are LITERAL immediates (do NOT add ImageBase)
// Always reject encrypted CameraCachePrivate (0x1AB0) garbage floats with |Location.x/y/z| > 500000.0f
bool DecryptCameraBlock(uintptr_t gameBase, uintptr_t encPtr, uint8_t* outBuf, int len) {
    uint8_t caseSel = Mem::Read<uint8_t>(gameBase + 0x92359E4);
    if (caseSel > 5) return false;

    switch (caseSel) {
    case 0: {
        uint32_t key = 0xA9F6C294u;
        for (int i = 0; i < len; ++i) {
            outBuf[i] = Mem::Read<uint8_t>(encPtr + 0x0A + i) ^ static_cast<uint8_t>(key);
            key -= 9;
        }
        return true;
    }
    case 1: {
        for (int i = 0; i < len; ++i) {
            uint8_t a = Mem::Read<uint8_t>(encPtr + 1 + i);
            uint8_t b = Mem::Read<uint8_t>(encPtr + 1 + i + 9);
            outBuf[i] = static_cast<uint8_t>(a + (~b));
        }
        return true;
    }
    case 2: {
        uint32_t key = 0xDE0E4F55u;
        for (int i = 0; i < len; ++i) {
            outBuf[i] = Mem::Read<uint8_t>(encPtr + 0x0A + i) ^ static_cast<uint8_t>(key);
            key += 11;
        }
        return true;
    }
    case 3: {
        uintptr_t stream = Mem::Read<uintptr_t>(encPtr + 4);
        if (!stream) return false;
        uint32_t edi = 0x071D3C28u;
        int half = len >> 1;
        for (int i = 0; i < len; ++i) {
            int idx = len + ((i & 1) + 1) * half - i;
            outBuf[i] = static_cast<uint8_t>(Mem::Read<uint8_t>(stream + idx) - (edi & 0xFF));
            edi ^= ~(static_cast<uint32_t>(i) << 4);
        }
        return true;
    }
    case 4: {
        uint32_t edi = 0x03A2B834u;
        for (int i = 0; i < len; ++i) {
            uint8_t src = Mem::Read<uint8_t>(encPtr + 9 + len - i);
            outBuf[i] = static_cast<uint8_t>(src + (edi & 0xFF));
            edi = (static_cast<uint32_t>(i * 4) ^ edi) ^ 1u;
        }
        return true;
    }
    case 5: {
        uintptr_t stream = Mem::Read<uintptr_t>(encPtr + 4);
        if (!stream) return false;
        uint32_t key = 0x1C372DA8u;
        for (int i = 0; i < len; ++i) {
            int idx = i + len * ((i % 3 != 1) + 1);
            outBuf[i] = Mem::Read<uint8_t>(stream + idx) ^ static_cast<uint8_t>(key);
            key += 17;
        }
        return true;
    }
    }
    return false;
}`;

    const nameDecryptCode = `// APlayerState::PlayerNamePrivate (0x300) — Lobby Name Decryption
void DecryptLobbyPlayerName(wchar_t* buf, int len) {
    uint32_t key = 0;
    for (int i = 0; i < len; ++i) {
        key = (key + 3) % 8;
        buf[i] = static_cast<wchar_t>(buf[i] ^ key);
    }
}`;

    const mkRows = (rows) => rows.map(([k, v, d]) =>
      `<tr><td class="prop-name">${esc(k)}</td><td class="off-cell" data-copy="${esc(v)}">${esc(v)}</td><td style="color:var(--text-dim)">${esc(d)}</td></tr>`
    ).join('');

    $('content').innerHTML = `<div class="container">
      <div class="page-head">
        <div>
          <div class="page-title">Retrac 14.60 SDK</div>
          <div class="page-sub">UE 4.26 · CL 14786821 · Click any offset to copy</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="section">
          <div class="section-head"><span class="section-title">Global RVAs</span></div>
          <table class="sdk-table">
            <thead><tr><th>Symbol</th><th>RVA</th><th>Notes</th></tr></thead>
            <tbody>${mkRows(globalRows)}</tbody>
          </table>
        </div>
        <div class="section">
          <div class="section-head"><span class="section-title">Non-Reflected Offsets</span></div>
          <table class="sdk-table">
            <thead><tr><th>Field</th><th>Offset</th><th>Notes</th></tr></thead>
            <tbody>${mkRows(nonReflectedRows)}</tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-head"><span class="section-title">Camera 6-Case Decryption (sub_141C4FE80)</span></div>
        <div class="section-note">
          In-game, <code>sub_1428B7E90</code> (gated by <code>byte_1492A36E4</code>) decrypts 12-byte vectors from <code>[rdx + 0x2E1]</code> / <code>[rdx + 0x2C0]</code>.
        </div>
        <div class="code-block"><button class="copy-code-btn" data-copy-code="0">Copy</button>${esc(cameraDecryptCode)}</div>
      </div>

      <div class="section">
        <div class="section-head"><span class="section-title">Lobby Player Name Decryption</span></div>
        <div class="code-block"><button class="copy-code-btn" data-copy-code="1">Copy</button>${esc(nameDecryptCode)}</div>
      </div>
    </div>`;

    const snippets = [cameraDecryptCode, nameDecryptCode];
    $('content').querySelectorAll('[data-copy-code]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(snippets[Number(btn.dataset.copyCode)], 'Code copied'));
    });
  }

  function renderClassOrStruct(isStruct) {
    const map = isStruct ? state.structs : state.classes;
    const obj = map.get(state.selected);
    if (!obj) {
      $('content').innerHTML = `<div class="empty-state">Select a ${isStruct ? 'struct' : 'class'} from the sidebar.</div>`;
      return;
    }

    const fns = !isStruct ? (state.functions.get(obj.name) || []) : [];

    let allMembers = obj.members.map((m) => ({ ...m, owner: obj.name, inherited: false }));
    if (state.showInherited && obj.inherits.length) {
      for (const parentName of obj.inherits) {
        const p = map.get(parentName);
        if (p) for (const m of p.members) allMembers.push({ ...m, owner: parentName, inherited: true });
      }
      allMembers.sort((a, b) => a.offset - b.offset || (a.bitIndex ?? -1) - (b.bitIndex ?? -1));
    }

    const mf = state.memberFilter.trim().toLowerCase();
    const filtered = mf
      ? allMembers.filter((m) => m.name.toLowerCase().includes(mf) || formatTypePlain(m.type).toLowerCase().includes(mf) || hex(m.offset).toLowerCase().includes(mf))
      : allMembers;

    const inheritHtml = obj.inherits.length
      ? `<div class="inherit-row"><span>Inherits</span> ${obj.inherits.map((p) => `<span class="inherit-link" data-jump="${isStruct ? 'structs' : 'classes'}:${esc(p)}">${esc(p)}</span>`).join('<span>→</span>')}</div>`
      : '';

    const rows = filtered.map((m) => {
      const bitStr = m.bitIndex !== null ? `<span class="bit-tag">: 1 (bit ${m.bitIndex}, 0x${(1 << m.bitIndex).toString(16).toUpperCase()})</span>` : '';
      const dimStr = m.arrayDim > 1 ? `[0x${m.arrayDim.toString(16).toUpperCase()}]` : '';
      return `<tr class="${m.inherited ? 'inherited' : ''}">
        <td class="off-cell" data-copy="${hex(m.offset)}">${hex(m.offset)}</td>
        <td class="size-cell">${hex(m.size)}</td>
        <td>${formatTypeHtml(m.type)}</td>
        <td class="prop-name">${esc(m.name)}${dimStr}${bitStr}</td>
        <td class="owner-tag">${m.inherited ? esc(m.owner) : ''}</td>
      </tr>`;
    }).join('');

    $('content').innerHTML = `<div class="container">
      <div class="page-head">
        <div>
          <div class="page-title">${esc(obj.name)}</div>
          <div class="meta-row">
            <span class="tag">Size ${hex(obj.size)} (${obj.size} B)</span>
            <span class="tag">${obj.members.length} members</span>
            ${fns.length ? `<span class="tag link" data-jump="functions:${esc(obj.name)}">${fns.length} functions →</span>` : ''}
          </div>
        </div>
        <div class="btn-row">
          ${obj.inherits.length ? `<button class="btn${state.showInherited ? ' active' : ''}" id="toggle-inherit">${state.showInherited ? 'Hide Inherited' : 'Show Inherited'}</button>` : ''}
          <button class="btn" id="copy-cpp">Copy C++</button>
        </div>
      </div>
      ${inheritHtml}
      <div class="filter-row">
        <input id="member-filter-input" type="text" placeholder="Filter members or 0xOffset..." value="${esc(state.memberFilter)}" />
        <span class="tag">${filtered.length} shown</span>
      </div>
      ${filtered.length ? `
        <table class="sdk-table">
          <thead><tr><th>Offset</th><th>Size</th><th>Type</th><th>Name</th><th>Owner</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : '<div class="empty-state">No matching members.</div>'}
    </div>`;

    $('toggle-inherit')?.addEventListener('click', () => { state.showInherited = !state.showInherited; renderContent(); });

    const mfEl = $('member-filter-input');
    if (mfEl) {
      mfEl.addEventListener('input', (e) => {
        state.memberFilter = e.target.value;
        renderContent();
        const el = $('member-filter-input');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }

    const buildCpp = (list) => {
      const parent = obj.inherits[0] ? ` : public ${obj.inherits[0]}` : '';
      let cpp = `// ${obj.name} | Size: ${hex(obj.size)}\n${isStruct ? 'struct' : 'class'} ${obj.name}${parent} {\n`;
      for (const m of list) {
        const bit = m.bitIndex !== null ? ` : 1 /* bit ${m.bitIndex}, mask 0x${(1 << m.bitIndex).toString(16).toUpperCase()} */` : '';
        const dim = m.arrayDim > 1 ? `[${m.arrayDim}]` : '';
        cpp += `    ${formatTypePlain(m.type)} ${m.name}${dim}${bit}; // ${hex(m.offset)} (${hex(m.size)})\n`;
      }
      cpp += `};\n`;
      return cpp;
    };

    $('copy-cpp').addEventListener('click', () => copyText(buildCpp(obj.members), `Copied ${obj.name}`));
  }

  function renderEnum() {
    const e = state.enums.get(state.selected);
    if (!e) {
      $('content').innerHTML = '<div class="empty-state">Select an enum from the sidebar.</div>';
      return;
    }
    const rows = e.values.map((v) =>
      `<tr><td class="prop-name">${esc(v.key)}</td><td class="off-cell" data-copy="${v.val}">${v.val}</td><td class="size-cell">${hex(v.val)}</td></tr>`
    ).join('');

    $('content').innerHTML = `<div class="container">
      <div class="page-head">
        <div>
          <div class="page-title">${esc(e.name)}</div>
          <div class="meta-row">
            <span class="tag">${esc(e.underlying)}</span>
            <span class="tag">${e.values.length} entries</span>
          </div>
        </div>
        <div class="btn-row"><button class="btn" id="copy-enum">Copy C++</button></div>
      </div>
      <table class="sdk-table">
        <thead><tr><th>Enumerator</th><th>Dec</th><th>Hex</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

    $('copy-enum').addEventListener('click', () => {
      let cpp = `enum class ${e.name} : ${e.underlying} {\n`;
      for (const v of e.values) cpp += `    ${v.key} = ${v.val},\n`;
      cpp += `};\n`;
      copyText(cpp, `Copied ${e.name}`);
    });
  }

  function renderFunctions() {
    const fns = state.functions.get(state.selected);
    if (!fns) {
      $('content').innerHTML = '<div class="empty-state">Select a class from the sidebar.</div>';
      return;
    }
    const mf = state.memberFilter.trim().toLowerCase();
    const filtered = mf ? fns.filter((f) => f.name.toLowerCase().includes(mf) || f.flags.toLowerCase().includes(mf)) : fns;

    const rows = filtered.map((f) => {
      const paramStr = f.params.map(([pt, pf, pn]) => `${pf ? esc(pf) + ' ' : ''}${formatTypeHtml(pt)} <span class="prop-name">${esc(pn)}</span>`).join(', ');
      return `<tr>
        <td class="off-cell" data-copy="${hex(f.rva)}">${f.rva ? hex(f.rva) : '-'}</td>
        <td>${formatTypeHtml(f.ret)} <span class="prop-name">${esc(f.name)}</span>(${paramStr})</td>
        <td class="owner-tag">${esc(f.flags)}</td>
      </tr>`;
    }).join('');

    $('content').innerHTML = `<div class="container">
      <div class="page-head">
        <div>
          <div class="page-title">${esc(state.selected)}</div>
          <div class="meta-row">
            <span class="tag">${fns.length} functions</span>
            ${state.classes.has(state.selected) ? `<span class="tag link" data-jump="classes:${esc(state.selected)}">Class layout →</span>` : ''}
          </div>
        </div>
      </div>
      <div class="filter-row">
        <input id="member-filter-input" type="text" placeholder="Filter by name or flag (Server, Net, Native)..." value="${esc(state.memberFilter)}" />
        <span class="tag">${filtered.length} shown</span>
      </div>
      <table class="sdk-table">
        <thead><tr><th>Exec RVA</th><th>Signature</th><th>Flags</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

    const mfEl = $('member-filter-input');
    if (mfEl) {
      mfEl.addEventListener('input', (e) => {
        state.memberFilter = e.target.value;
        renderContent();
        const el = $('member-filter-input');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }
  }

  function renderPropSearch() {
    const q = state.memberFilter.trim().toLowerCase();
    let body = '<div class="empty-state">Type 2+ characters (e.g. bIsDying, CurrentWeapon, TeamIndex) to search across all classes &amp; structs.</div>';

    if (q.length >= 2) {
      const hits = [];
      const scan = (map, kind) => {
        for (const obj of map.values()) {
          for (const m of obj.members) {
            if (m.name.toLowerCase().includes(q)) {
              hits.push({ kind, owner: obj.name, m });
              if (hits.length >= 250) return;
            }
          }
          if (hits.length >= 250) return;
        }
      };
      scan(state.classes, 'classes');
      if (hits.length < 250) scan(state.structs, 'structs');

      if (!hits.length) {
        body = `<div class="empty-state">No matches for "${esc(state.memberFilter)}".</div>`;
      } else {
        const rows = hits.map(({ kind, owner, m }) => `<tr>
          <td><span class="${kind === 'classes' ? 't-class' : 't-struct'}" data-jump="${kind}:${esc(owner)}">${esc(owner)}</span></td>
          <td class="off-cell" data-copy="${hex(m.offset)}">${hex(m.offset)}</td>
          <td>${formatTypeHtml(m.type)}</td>
          <td class="prop-name">${esc(m.name)}${m.bitIndex !== null ? `<span class="bit-tag">: 1 (bit ${m.bitIndex})</span>` : ''}</td>
        </tr>`).join('');
        body = `<div style="margin-bottom:10px"><span class="tag">${hits.length}${hits.length === 250 ? '+' : ''} matches</span></div>
          <table class="sdk-table">
            <thead><tr><th>Owner</th><th>Offset</th><th>Type</th><th>Property</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>`;
      }
    }

    $('content').innerHTML = `<div class="container">
      <div class="page-head"><div><div class="page-title">Property Search</div><div class="page-sub">Search every field across 16,000+ classes &amp; structs</div></div></div>
      <div class="prop-search-bar">
        <input id="global-prop-input" type="text" placeholder="Search property name..." value="${esc(state.memberFilter)}" />
      </div>
      ${body}
    </div>`;

    const inp = $('global-prop-input');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      inp.addEventListener('input', (e) => {
        state.memberFilter = e.target.value;
        syncHash();
        renderPropSearch();
      });
    }
  }

  function renderContent() {
    if (!state.loaded) return;
    if (state.tab === 'offsets') renderOffsetsPage();
    else if (state.tab === 'classes') renderClassOrStruct(false);
    else if (state.tab === 'structs') renderClassOrStruct(true);
    else if (state.tab === 'enums') renderEnum();
    else if (state.tab === 'functions') renderFunctions();
    else if (state.tab === 'propsearch') renderPropSearch();
  }

  function switchTab(tab, selectItem = null, updateHash = true) {
    state.tab = tab;
    if (tab !== 'propsearch') state.memberFilter = '';
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (selectItem) {
      state.selected = selectItem;
      state.search = '';
      $('sidebar-search').value = '';
    } else if (tab === 'classes' && !state.classes.has(state.selected)) {
      state.selected = state.classes.has('AFortPlayerPawn') ? 'AFortPlayerPawn' : state.classNames[0];
    } else if (tab === 'structs' && !state.structs.has(state.selected)) {
      state.selected = state.structs.has('FMinimalViewInfo') ? 'FMinimalViewInfo' : state.structNames[0];
    } else if (tab === 'enums' && !state.enums.has(state.selected)) {
      state.selected = state.enumNames[0];
    } else if (tab === 'functions' && !state.functions.has(state.selected)) {
      state.selected = state.functions.has('AFortPlayerController') ? 'AFortPlayerController' : state.funcClassNames[0];
    }
    if (updateHash) syncHash();
    renderSidebar();
    renderContent();
  }

  $('brand-home').addEventListener('click', () => switchTab('offsets'));

  $('tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (btn) switchTab(btn.dataset.tab);
  });

  $('sidebar-search').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderSidebar();
  });

  $('item-list').addEventListener('click', (e) => {
    const item = e.target.closest('.list-item');
    if (!item) return;
    state.selected = item.dataset.select;
    state.memberFilter = '';
    syncHash();
    renderSidebar();
    renderContent();
  });

  $('content').addEventListener('click', (e) => {
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      const [tab, target] = jump.dataset.jump.split(':');
      switchTab(tab, target);
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) copyText(copy.dataset.copy, `Copied ${copy.dataset.copy}`);
  });

  window.addEventListener('hashchange', () => { if (state.loaded) applyHash(); });

  document.addEventListener('keydown', (e) => {
    if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      if (state.tab === 'propsearch') $('global-prop-input')?.focus();
      else if (state.tab !== 'offsets') $('sidebar-search')?.focus();
      else switchTab('propsearch');
    }
  });

  async function init() {
    try {
      const [clsRes, strRes, enmRes, fnRes] = await Promise.all([
        fetch('data/ClassesInfo.json').then((r) => r.json()),
        fetch('data/StructsInfo.json').then((r) => r.json()),
        fetch('data/EnumsInfo.json').then((r) => r.json()),
        fetch('data/FunctionsInfo.json').then((r) => r.json()),
      ]);

      parseObjectMap(clsRes.data || [], state.classes);
      parseObjectMap(strRes.data || [], state.structs);
      parseEnums(enmRes.data || []);
      parseFunctions(fnRes.data || []);

      state.classNames = Array.from(state.classes.keys()).sort();
      state.structNames = Array.from(state.structs.keys()).sort();
      state.enumNames = Array.from(state.enums.keys()).sort();
      state.funcClassNames = Array.from(state.functions.keys()).sort();

      $('cnt-classes').textContent = state.classNames.length.toLocaleString();
      $('cnt-structs').textContent = state.structNames.length.toLocaleString();
      $('cnt-enums').textContent = state.enumNames.length.toLocaleString();
      $('cnt-functions').textContent = state.funcClassNames.length.toLocaleString();
      $('load-status').textContent = 'ready';

      state.loaded = true;
      applyHash();
    } catch (err) {
      $('load-status').textContent = 'error';
      $('load-status').style.color = 'var(--red)';
      $('content').innerHTML = `<div class="container">
        <div class="section">
          <div class="section-head"><span class="section-title">Local file:// restriction</span></div>
          <div class="section-note">Run <code>python -m http.server 8080</code> in this folder and open <code>http://localhost:8080</code>, or deploy to GitHub Pages.</div>
          <div class="code-block">${esc(err.message || err)}</div>
        </div>
      </div>`;
    }
  }

  init();
})();
