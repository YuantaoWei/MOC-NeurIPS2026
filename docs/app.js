(function () {
  'use strict';

  // -----------------------------
  // 1. Phase Tabs (Section 3)
  // -----------------------------
  const PHASES = {
    setup: {
      title: 'Problem Setup: Pairwise Judgments as Mixture of Causal Chains',
      desc: String.raw`For a DAG \(G=(V,E)\) with \(p=|V|\) variables, experts answer whether one variable is causally upstream of another. Responses \(y_i\in[-c,c]\) encode direction and confidence. MOC decomposes the DAG into overlapping chains \(C_1,\ldots,C_K\), each with a sparse potential vector \(\boldsymbol{\phi}_k\in\mathbb{R}^p\).`,
      eqLabel: 'Equation (1) · Observation model',
      equations: [
        String.raw`y_i = \mathbf z_i^\top\!\sum_{k=1}^K
          \Bigl[\mathbf{1}\bigl[(u_i,v_i)\in\mathcal R(C_k)\bigr]
          \allowbreak{}\cdot w_k\boldsymbol{\phi}_k\Bigr] +\nobreak\varepsilon_i.`
      ],
      eqNote: String.raw`The contrast vector \(\mathbf z_i\) has entries \(+1\) at \(u_i\) and \(-1\) at \(v_i\). The weight of chain \(k\) is \(w_k\ge 0\).`,
      bullets: [
        String.raw`A score of \(y_i=0\) indicates no perceived causal relationship.`,
        String.raw`Each chain \(C_k\) covers a locally coherent subset of variables.`,
        'The potential vector is zero outside its chain.'
      ]
    },
    p1: {
      title: 'Phase I: Sequential Chain Discovery',
      desc: String.raw`Each round extracts a dominant chain from the active comparisons \(\mathcal A_m\). It initializes the chain with \(\ell_1\)-regularized least squares, refines it with iteratively reweighted least squares (IRLS), then refits it on the \(\lceil\rho |V|\rceil\) highest-weight comparisons.`,
      eqLabel: 'Selected equations (2)–(6) · Chain discovery',
      equations: [
        String.raw`\boldsymbol{\phi}_m^{(0)} =
          \operatorname*{arg\,min}_{\boldsymbol{\phi}}\!\Bigl\{
          \tfrac12\|\mathbf y_{\mathcal A_m}-\mathbf Z_{\mathcal A_m}\boldsymbol{\phi}\|_2^2
          \allowbreak{}+\lambda\|\boldsymbol{\phi}\|_1\Bigr\}`,
        String.raw`w_{i,m}^{(t)} =
          \left(1+\eta\left(r_{i,m}^{(t)}/\bar r_m^{(t)}\right)^2\right)^{-1}`,
        String.raw`\mathcal A_{m+1} =
          \{i\in\mathcal A_m\mid w_{i,m}\le w_{\mathrm{th}}\}.`
      ],
      bullets: [
        String.raw`The \(\ell_1\) penalty selects nodes active in the current chain.`,
        String.raw`IRLS uses the median residual scale \(\bar r_m^{(t)}\) to downweight noisy or inconsistent judgments.`,
        'Comparisons poorly explained by the current chain pass to the next round.'
      ]
    },
    p2: {
      title: 'Phase II: Joint Refinement via Reweighting',
      desc: String.raw`Phase II reintroduces all \(n\) comparisons. It computes inverse-squared residual responsibilities, sharpens assignments with the threshold \(\tau_i=1/M_i\), and applies the node-level coherence filter \(N_{j,m}^{(t)}\) before updating each chain’s potentials.`,
      eqLabel: 'Selected equations (7)–(10) · Joint refinement',
      equations: [
        String.raw`W_{i,m}^{(\mathrm{II},t)} =
          \frac{(|r_{i,m}|+\varepsilon)^{-2}}
            {\sum_{\ell=1}^M (|r_{i,\ell}|+\varepsilon)^{-2}}`,
        String.raw`\widetilde W_{i,m}^{(t)} =
          W_{\mathrm{hard},i,m}^{(t)}\allowbreak{}\,
            \mathbf{1}\{N_{u_i,m}=1,\,N_{v_i,m}=1\}`,
        String.raw`\boldsymbol{\phi}_m^{(\mathrm{II},t)} =
          (\mathbf Z^\top\widetilde W_m\mathbf Z)^\dagger
          \allowbreak{}\,\mathbf Z^\top\widetilde W_m\mathbf y.`
      ],
      bullets: [
        'Ablation results (Table 2) show that joint refinement drives the largest drops in structural Hamming distance and false positive rate.',
        'The coherence filter checks both endpoints of each comparison.',
        'Comparisons can move to a better-fitting chain.'
      ]
    },
    p3: {
      title: 'Phase III: Graph Decoding & MWFAS Aggregation',
      desc: String.raw`Adjacent pairs in the refined chain order \(\widehat{\mathcal R}(C_m)\) receive weights \(\delta_m(u,v)\). These weights sum across chains to give the edge confidence \(\delta(e)\). The Minimum Weighted Feedback Arc Set (MWFAS) heuristic removes cycles, then reinserts edges in descending order of weight whenever doing so preserves acyclicity.`,
      eqLabel: 'Equations (11)–(12) · Edge weights and cycle removal',
      equations: [
        String.raw`\delta_m(u,v) =
          \phi_m^{(\mathrm{II})}(u)-\phi_m^{(\mathrm{II})}(v)>0`,
        String.raw`\delta(e) =
          \sum_{m=1}^M \mathbf{1}\{e\in\mathcal E_m\}\,\delta_m(e)`,
        String.raw`\Delta(C) = \min_{(u,v)\in C}\delta(u,v).`
      ],
      eqNote: String.raw`Subtract \(\Delta(C)\) from each edge in the cycle and remove edges whose weights reach zero. Repeat until the graph is acyclic.`,
      bullets: [
        String.raw`The aggregated weight \(\delta(e)\) reflects agreement across chains.`,
        'When both directions appear, the higher-weight direction survives.',
        'Greedy reinsertion preserves a valid DAG.'
      ]
    }
  };

  const phaseTabs = Array.from(document.querySelectorAll('.tab-btn[data-phase]'));
  const phasePanel = document.getElementById('phase-panel');

  function renderPhase(key) {
    const p = PHASES[key];
    phasePanel.innerHTML = String.raw`
      <div class="phase-grid">
        <div class="phase-intro">
          <h3>${p.title}</h3>
          <p>${p.desc}</p>
        </div>
        <div class="eq-box" role="region" aria-label="${p.eqLabel}" tabindex="0">
          <div class="eq-label">${p.eqLabel}</div>
          <div class="eq-math">
            ${p.equations.map((equation) => String.raw`<div>\(\displaystyle ${equation}\)</div>`).join('')}
          </div>
          ${p.eqNote ? `<p class="eq-note">${p.eqNote}</p>` : ''}
        </div>
        <ul>
          ${p.bullets.map((bullet) => `<li>${bullet}</li>`).join('')}
        </ul>
      </div>
    `;
    window.renderMathInElement?.(phasePanel);
  }

  function selectPhase(tab) {
    phaseTabs.forEach((other) => {
      const selected = other === tab;
      other.classList.toggle('active', selected);
      other.setAttribute('aria-selected', String(selected));
      other.tabIndex = selected ? 0 : -1;
    });
    phasePanel.setAttribute('aria-labelledby', tab.id);
    renderPhase(tab.dataset.phase);
  }

  phaseTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectPhase(tab));
    tab.addEventListener('keydown', (event) => {
      const destinations = {
        ArrowLeft: (index + phaseTabs.length - 1) % phaseTabs.length,
        ArrowRight: (index + 1) % phaseTabs.length,
        Home: 0,
        End: phaseTabs.length - 1
      };
      const next = phaseTabs[destinations[event.key]];
      if (!next) return;
      event.preventDefault();
      selectPhase(next);
      next.focus();
    });
  });
  renderPhase('setup');
  window.renderMathInElement?.(document.getElementById('theory'));

  // -----------------------------
  // 2. Interactive Graph Demo
  // -----------------------------
  const svgEl = document.getElementById('demo-svg');
  const legendEl = document.getElementById('demo-legend');
  const sidebarEl = document.getElementById('demo-sidebar');
  const modeBadgeEl = document.getElementById('demo-mode-badge');

  let activeScenario = 'fig2';
  let fig2Step = 'input';
  let asiaMode = 'moc';
  let asiaNoise = 1;

  const FIG2_NODES = {
    A: { x: 245, y: 58, label: 'A' },
    B: { x: 135, y: 175, label: 'B' },
    C: { x: 245, y: 298, label: 'C' },
    D: { x: 390, y: 175, label: 'D' },
    E: { x: 505, y: 78, label: 'E' }
  };

  const FIG2_STEPS = {
    input: {
      title: 'Step 0: Noisy Human Pairwise Judgments',
      explain: 'Multiple respondents rate ordered variable pairs on [-10, 10]. Notice that (C, E) receives weak/noisy scores suggesting C -> E even though the true link is E -> D -> C, creating conflicting local signals.',
      metrics: [
        { val: '5 pairs', lbl: 'Queried (sample)' },
        { val: 'Noisy', lbl: 'Cross-subject' },
        { val: 'Cyclic', lbl: 'Raw edge votes' }
      ],
      edges: [
        { u: 'A', v: 'B', color: '#64748b', label: '8, 6, ..., 5', style: 'solid' },
        { u: 'B', v: 'C', color: '#64748b', label: '7, 3, ..., 8', style: 'solid' },
        { u: 'A', v: 'C', color: '#94a3b8', label: '2, 1, ..., 2', style: 'dashed' },
        { u: 'A', v: 'D', color: '#64748b', label: 'upstream', style: 'solid' },
        { u: 'D', v: 'C', color: '#64748b', label: 'upstream', style: 'solid' },
        { u: 'C', v: 'E', color: '#dc2626', label: '0, 4, ..., 2', style: 'dashed' },
        { u: 'E', v: 'D', color: '#64748b', label: 'noisy', style: 'dashed' }
      ],
      legend: [
        { color: '#64748b', text: 'Consistent pairwise signal' },
        { color: '#dc2626', text: 'Noisy / conflicting rating (C -> E)' }
      ]
    },
    global: {
      title: 'Baseline: Single Global Ordering (Misspecified)',
      explain: 'Forcing all responses into one global potential vector phi forces an artificial total order across parallel branches (e.g., placing B before D or D before B), creating spurious cross-branch edges like B -> D and E -> B.',
      metrics: [
        { val: '1 order', lbl: 'Global constraint' },
        { val: '+3 edges', lbl: 'Spurious links' },
        { val: 'Higher FPR', lbl: 'Over-dense graph' }
      ],
      edges: [
        { u: 'A', v: 'B', color: '#0f172a', style: 'solid' },
        { u: 'B', v: 'C', color: '#0f172a', style: 'solid' },
        { u: 'A', v: 'D', color: '#0f172a', style: 'solid' },
        { u: 'D', v: 'C', color: '#0f172a', style: 'solid' },
        { u: 'E', v: 'D', color: '#0f172a', style: 'solid' },
        { u: 'A', v: 'C', color: '#0284c7', label: 'spurious', style: 'dashed' },
        { u: 'B', v: 'D', color: '#0284c7', label: 'spurious', style: 'dashed' },
        { u: 'E', v: 'B', color: '#0284c7', label: 'spurious', style: 'dashed' }
      ],
      legend: [
        { color: '#0f172a', text: 'True DAG edges' },
        { color: '#0284c7', text: 'Spurious cross-branch edges from total order' }
      ]
    },
    p1: {
      title: 'Phase I: Sequential Chain Discovery',
      explain: 'LASSO + IRLS peels one dominant chain at a time: Chain 1 (A -> B -> C), Chain 2 (A -> D -> C), and Chain 3 (E -> D -> C). Overlapping variables (A, C, D) can belong to multiple local narratives.',
      metrics: [
        { val: '3 chains', lbl: 'Discovered' },
        { val: 'Sparse', lbl: 'L1 selection' },
        { val: 'IRLS', lbl: 'Outlier robust' }
      ],
      edges: [
        { u: 'A', v: 'B', color: '#1d4ed8', label: 'Chain 1', style: 'solid' },
        { u: 'B', v: 'C', color: '#1d4ed8', label: 'Chain 1', style: 'solid' },
        { u: 'A', v: 'D', color: '#059669', label: 'Chain 2', style: 'solid', curve: -18 },
        { u: 'D', v: 'C', color: '#059669', label: 'Chain 2', style: 'solid', curve: -18 },
        { u: 'E', v: 'D', color: '#d97706', label: 'Chain 3', style: 'solid', curve: 14 },
        { u: 'D', v: 'C', color: '#d97706', label: 'Chain 3', style: 'solid', curve: 18 }
      ],
      legend: [
        { color: '#1d4ed8', text: 'Chain 1: A -> B -> C' },
        { color: '#059669', text: 'Chain 2: A -> D -> C' },
        { color: '#d97706', text: 'Chain 3: E -> D -> C' }
      ]
    },
    p2: {
      title: 'Phase II: Node-Aware Joint Reweighting',
      explain: 'All pairs are reintroduced. Soft responsibilities + node-level coherence checks ensure boundary pairs migrate to compatible chains and noisy pair (C, E) receives negligible coherent weight.',
      metrics: [
        { val: 'Soft W', lbl: 'Reassigned' },
        { val: 'N_{j,m}=1', lbl: 'Node coherent' },
        { val: 'Refined', lbl: 'Chain weights' }
      ],
      edges: [
        { u: 'A', v: 'B', color: '#1d4ed8', label: 'high conf', style: 'solid', width: 3.4 },
        { u: 'B', v: 'C', color: '#1d4ed8', label: 'high conf', style: 'solid', width: 3.4 },
        { u: 'A', v: 'D', color: '#059669', label: 'high conf', style: 'solid', width: 3.2 },
        { u: 'D', v: 'C', color: '#059669', label: '2 chains', style: 'solid', width: 3.8 },
        { u: 'E', v: 'D', color: '#d97706', label: 'moderate', style: 'solid', width: 2.8 },
        { u: 'C', v: 'E', color: '#cbd5e1', label: 'low weight', style: 'dashed', width: 1.8 }
      ],
      legend: [
        { color: '#1d4ed8', text: 'Refined Chain 1' },
        { color: '#059669', text: 'Shared edge D -> C reinforced' },
        { color: '#cbd5e1', text: 'Weakly supported C -> E downweighted' }
      ]
    },
    p3: {
      title: 'Phase III: MWFAS Decoding -> Valid DAG',
      explain: 'Aggregating adjacent chain pairs gives cumulative edge confidences delta(e). The weak cycle edge C -> E in (C -> E -> D -> C) has the minimum weight and is peeled by MWFAS, yielding the exact valid DAG!',
      metrics: [
        { val: '5 edges', lbl: 'Exact DAG' },
        { val: '0', lbl: 'Cycles left' },
        { val: 'SHD = 0', lbl: 'Recovered' }
      ],
      edges: [
        { u: 'A', v: 'B', color: '#059669', style: 'solid', width: 3 },
        { u: 'B', v: 'C', color: '#059669', style: 'solid', width: 3 },
        { u: 'A', v: 'D', color: '#059669', style: 'solid', width: 3 },
        { u: 'D', v: 'C', color: '#059669', style: 'solid', width: 3 },
        { u: 'E', v: 'D', color: '#059669', style: 'solid', width: 3 },
        { u: 'C', v: 'E', color: '#dc2626', label: 'pruned (MWFAS)', style: 'dashed', width: 2 }
      ],
      legend: [
        { color: '#059669', text: 'Recovered valid DAG edges' },
        { color: '#dc2626', text: 'Weak cycle edge C -> E pruned by MWFAS' }
      ]
    }
  };

  // Asia network layout (matching Figure 12 of paper)
  const ASIA_NODES = {
    Asia:  { x: 95,  y: 72,  label: 'Asia' },
    Smok:  { x: 95,  y: 258, label: 'Smoking' },
    TB:    { x: 255, y: 118, label: 'Tuberculosis' },
    LC:    { x: 255, y: 50,  label: 'Lung Cancer' },
    Bron:  { x: 255, y: 286, label: 'Bronchitis' },
    Bio:   { x: 415, y: 120, label: 'Biomarker' },
    Xray:  { x: 555, y: 74,  label: 'Chest X-ray' },
    Dysp:  { x: 555, y: 248, label: 'Dyspnoea' }
  };

  const ASIA_TRUE_EDGES = [
    ['Asia', 'TB'], ['TB', 'Bio'], ['Smok', 'LC'], ['LC', 'Bio'],
    ['Smok', 'Bron'], ['Bio', 'Xray'], ['Bio', 'Dysp'], ['Bron', 'Dysp']
  ];

  // Deterministic illustrative edges matched to paper Fig 4 trends
  function getAsiaSnapshot(mode, sigma) {
    if (mode === 'gt') {
      return {
        edges: ASIA_TRUE_EDGES.map(([u, v]) => ({ u, v, color: '#0f172a', style: 'solid' })),
        metrics: [
          { val: '8', lbl: 'True Edges' },
          { val: '0', lbl: 'SHD' },
          { val: '0.000', lbl: 'FPR' }
        ],
        explain: 'Ground-truth Asia Bayesian Network (8 nodes, 8 directed edges): three overlapping mechanistic clinical pathways (TB, Lung Cancer, Bronchitis) converging on Biomarker, Chest X-ray, and Dyspnoea.',
        legend: [{ color: '#0f172a', text: 'Ground-truth directed edges' }]
      };
    }

    if (mode === 'moc') {
      // Paper Fig 4 Asia values approx: sigma=0 -> Dtop=0, SHD=7, FPR=0.063; sigma=1..4 -> SHD ~11-12.5, FPR ~0.14-0.16
      const paperStats = [
        { shd: '7', fpr: '0.063', dtop: '0', extra: [['Smok', 'Xray']], missing: [] },
        { shd: '~11', fpr: '~0.14', dtop: '~0.7', extra: [['Smok', 'Xray'], ['TB', 'Dysp']], missing: [['Bio', 'Dysp']] },
        { shd: '~12', fpr: '~0.15', dtop: '~1.6', extra: [['Smok', 'Xray'], ['TB', 'Dysp'], ['Asia', 'Bio']], missing: [['Bio', 'Dysp']] },
        { shd: '~12', fpr: '~0.15', dtop: '~1.9', extra: [['Smok', 'Xray'], ['TB', 'Dysp'], ['Asia', 'Bio']], missing: [['Bio', 'Dysp']] },
        { shd: '~12.5', fpr: '~0.16', dtop: '~1.9', extra: [['Smok', 'Xray'], ['TB', 'Dysp'], ['Asia', 'Bio'], ['LC', 'Xray']], missing: [['Bio', 'Dysp']] }
      ][sigma];

      const edges = [];
      ASIA_TRUE_EDGES.forEach(([u, v]) => {
        const isMissing = paperStats.missing.some(([mu, mv]) => mu === u && mv === v);
        if (!isMissing) edges.push({ u, v, color: '#059669', style: 'solid' });
      });
      paperStats.extra.forEach(([u, v]) => {
        edges.push({ u, v, color: '#0284c7', style: 'dashed' });
      });

      return {
        edges,
        metrics: [
          { val: paperStats.dtop, lbl: 'D_top (Fig. 4)' },
          { val: paperStats.shd, lbl: 'SHD (Fig. 4)' },
          { val: paperStats.fpr, lbl: 'FPR (Fig. 4)' }
        ],
        explain: `MOC at noise sigma = ${sigma}: Modeling local clinical pathways preserves sparse structure and keeps False Positive Rate around ${paperStats.fpr} (vs. ~0.40–0.50 for global ranking baselines).`,
        legend: [
          { color: '#059669', text: 'Recovered true edges' },
          { color: '#0284c7', text: 'Illustrative spurious shortcut' }
        ]
      };
    }

    // Global ordering (BT/RC style): dense spurious cross-branch edges
    const globalStats = [
      { shd: '10', fpr: '0.357', dtop: '0' },
      { shd: '~16', fpr: '~0.45', dtop: '~0.3' },
      { shd: '~15.5', fpr: '~0.44', dtop: '~1.2' },
      { shd: '~16', fpr: '~0.45', dtop: '~1.6' },
      { shd: '~16.6', fpr: '~0.46', dtop: '~1.8' }
    ][sigma];

    const extraAll = [
      ['Asia', 'Bio'], ['Asia', 'Xray'], ['Smok', 'Bio'], ['Smok', 'Xray'],
      ['Smok', 'Dysp'], ['TB', 'Xray'], ['LC', 'Xray'], ['LC', 'Dysp'],
      ['TB', 'Dysp'], ['Asia', 'LC'], ['Bron', 'Xray'], ['LC', 'Bron']
    ];
    const count = 6 + sigma;
    const edges = ASIA_TRUE_EDGES.slice(0, sigma >= 3 ? 7 : 8).map(([u, v]) => ({ u, v, color: '#0f172a', style: 'solid' }));
    extraAll.slice(0, count).forEach(([u, v]) => edges.push({ u, v, color: '#0284c7', style: 'dashed' }));
    if (sigma >= 2) edges.push({ u: 'Xray', v: 'Bio', color: '#dc2626', style: 'dashed' });

    return {
      edges,
      metrics: [
        { val: globalStats.dtop, lbl: 'D_top (BT/RC)' },
        { val: globalStats.shd, lbl: 'SHD (Fig. 4)' },
        { val: globalStats.fpr, lbl: 'FPR (Fig. 4)' }
      ],
      explain: `Global Ordering (BT-Score / RC) at sigma = ${sigma}: Collapsing distinct pathways into a single hierarchy induces dense cross-branch shortcuts, driving FPR up to ${globalStats.fpr}.`,
      legend: [
        { color: '#0f172a', text: 'True edges' },
        { color: '#0284c7', text: 'Spurious global-order edges' },
        { color: '#dc2626', text: 'Reversed edge under noise' }
      ]
    };
  }

  function renderSVGGraph(nodes, edges, pillNodes) {
    const defs = `
      <defs>
        ${['#0f172a', '#64748b', '#94a3b8', '#cbd5e1', '#0284c7', '#dc2626', '#1d4ed8', '#059669', '#d97706']
          .map(
            (c) => `
          <marker id="arr-${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="${c}" />
          </marker>`
          )
          .join('')}
      </defs>
    `;

    const edgePaths = edges
      .map((e) => {
        const a = nodes[e.u];
        const b = nodes[e.v];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const padA = pillNodes ? 34 : 25;
        const padB = pillNodes ? 36 : 27;
        const sx = a.x + ux * padA;
        const sy = a.y + uy * padA;
        const tx = b.x - ux * padB;
        const ty = b.y - uy * padB;
        const curve = e.curve || 0;
        const nx = -uy * curve;
        const ny = ux * curve;
        const mx = (sx + tx) / 2 + nx;
        const my = (sy + ty) / 2 + ny;
        const d = curve ? `M ${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}` : `M ${sx} ${sy} L ${tx} ${ty}`;
        const dash = e.style === 'dashed' ? 'stroke-dasharray="6,4"' : '';
        const sw = e.width || 2.4;
        const labelHtml = e.label
          ? `<rect x="${mx - 32}" y="${my - 10}" width="64" height="17" rx="6" fill="#ffffff" fill-opacity="0.92" stroke="${e.color}" stroke-opacity="0.35" stroke-width="0.8"/>
             <text x="${mx}" y="${my + 2}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${e.color}">${e.label}</text>`
          : '';
        return `<path d="${d}" fill="none" stroke="${e.color}" stroke-width="${sw}" ${dash} marker-end="url(#arr-${e.color.slice(1)})" />${labelHtml}`;
      })
      .join('');

    const nodeEls = Object.values(nodes)
      .map((n) => {
        if (pillNodes) {
          const w = Math.max(76, n.label.length * 7.8 + 18);
          return `
            <g transform="translate(${n.x},${n.y})">
              <rect x="${-w / 2}" y="-16" width="${w}" height="32" rx="16" fill="#ffffff" stroke="#1e293b" stroke-width="1.8" />
              <text text-anchor="middle" y="4" font-size="11.5" font-weight="600" fill="#0f172a">${n.label}</text>
            </g>
          `;
        }
        return `
          <g transform="translate(${n.x},${n.y})">
            <circle r="23" fill="#eff6ff" stroke="#1e293b" stroke-width="2" />
            <text text-anchor="middle" y="5" font-size="15" font-weight="700" fill="#0f172a">${n.label}</text>
          </g>
        `;
      })
      .join('');

    svgEl.innerHTML = defs + edgePaths + nodeEls;
  }

  function renderDemo() {
    if (activeScenario === 'fig2') {
      modeBadgeEl.textContent = 'Paper Walkthrough (Figure 2, Nodes A–E)';
      const st = FIG2_STEPS[fig2Step];
      renderSVGGraph(FIG2_NODES, st.edges, false);
      legendEl.innerHTML = st.legend
        .map((l) => `<span class="legend-chip"><span class="legend-swatch" style="background:${l.color};"></span>${l.text}</span>`)
        .join('');

      sidebarEl.innerHTML = `
        <div>
          <div class="eq-label">Select Pipeline Stage</div>
          <div class="step-buttons">
            <button class="step-btn ${fig2Step === 'input' ? 'active' : ''}" data-step="input">Raw ratings</button>
            <button class="step-btn ${fig2Step === 'global' ? 'active' : ''}" data-step="global">Global Order</button>
            <button class="step-btn ${fig2Step === 'p1' ? 'active' : ''}" data-step="p1">Phase I</button>
            <button class="step-btn ${fig2Step === 'p2' ? 'active' : ''}" data-step="p2">Phase II</button>
            <button class="step-btn ${fig2Step === 'p3' ? 'active' : ''}" data-step="p3">Phase III (DAG)</button>
          </div>
        </div>
        <div class="demo-explain">
          <h4>${st.title}</h4>
          <p>${st.explain}</p>
        </div>
        <div class="mini-metrics">
          ${st.metrics.map((m) => `<div class="mini-metric"><div class="val">${m.val}</div><div class="lbl">${m.lbl}</div></div>`).join('')}
        </div>
        <div style="font-size:0.78rem; color:var(--ink-soft);">
          <strong>Sample Elicited Pairs (Fig. 2):</strong> (A,B): [8, 6, ..., 5], (B,C): [7, 3, ..., 8], (A,C): [2, 1, ..., 2], (C,E): [0, 4, ..., 2], (D,E): [1, 2, ..., 0].
        </div>
      `;

      sidebarEl.querySelectorAll('.step-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          fig2Step = btn.dataset.step;
          renderDemo();
          sidebarEl.querySelector('.step-btn.active').focus();
        });
      });
    } else {
      modeBadgeEl.textContent = 'Asia Network (8 nodes, 8 edges) · Calibrated to Fig. 4';
      const snap = getAsiaSnapshot(asiaMode, asiaNoise);
      renderSVGGraph(ASIA_NODES, snap.edges, true);
      legendEl.innerHTML = snap.legend
        .map((l) => `<span class="legend-chip"><span class="legend-swatch" style="background:${l.color};"></span>${l.text}</span>`)
        .join('');

      sidebarEl.innerHTML = `
        <div>
          <div class="eq-label">Comparison View</div>
          <div class="step-buttons">
            <button class="step-btn ${asiaMode === 'gt' ? 'active' : ''}" data-asia="gt">Ground Truth</button>
            <button class="step-btn ${asiaMode === 'moc' ? 'active' : ''}" data-asia="moc">MOC (Ours)</button>
            <button class="step-btn ${asiaMode === 'global' ? 'active' : ''}" data-asia="global">Global Order (BT/RC)</button>
          </div>
        </div>
        <div class="noise-control">
          <div class="noise-header">
            <label for="asia-noise-slider">Rating noise level</label>
            <output for="asia-noise-slider">&sigma; = ${asiaNoise}</output>
          </div>
          <input id="asia-noise-slider" type="range" min="0" max="4" step="1" value="${asiaNoise}" ${asiaMode === 'gt' ? 'disabled' : ''} />
        </div>
        <div class="demo-explain">
          <h4>${asiaMode === 'gt' ? 'Asia Ground-Truth Graph' : asiaMode === 'moc' ? 'MOC Chain-Level Recovery' : 'Global Linear Ordering Baseline'}</h4>
          <p>${snap.explain}</p>
        </div>
        <div class="mini-metrics">
          ${snap.metrics.map((m) => `<div class="mini-metric"><div class="val">${m.val}</div><div class="lbl">${m.lbl}</div></div>`).join('')}
        </div>
      `;

      sidebarEl.querySelectorAll('.step-btn[data-asia]').forEach((btn) => {
        btn.addEventListener('click', () => {
          asiaMode = btn.dataset.asia;
          renderDemo();
          sidebarEl.querySelector('.step-btn.active').focus();
        });
      });
      const slider = document.getElementById('asia-noise-slider');
      if (slider) {
        slider.addEventListener('input', (e) => {
          asiaNoise = Number(e.target.value);
          const snapshot = getAsiaSnapshot(asiaMode, asiaNoise);
          renderSVGGraph(ASIA_NODES, snapshot.edges, true);
          sidebarEl.querySelector('.noise-header output').textContent = `σ = ${asiaNoise}`;
          sidebarEl.querySelector('.demo-explain p').textContent = snapshot.explain;
          sidebarEl.querySelectorAll('.mini-metric .val').forEach((value, index) => {
            value.textContent = snapshot.metrics[index].val;
          });
        });
      }
    }
  }

  document.querySelectorAll('.seg-btn[data-scenario]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn[data-scenario]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeScenario = btn.dataset.scenario;
      renderDemo();
    });
  });
  renderDemo();

  // -----------------------------
  // 3. Table 1 (Interactive)
  // -----------------------------
  const TABLE1 = {
    Asia: [
      { m: 'RC-Score', dtop: 2, shd: 12, prec: 0.333, fpr: 0.429 },
      { m: 'BT-Score', dtop: 0, shd: 10, prec: 0.444, fpr: 0.357 },
      { m: 'TSPRank', dtop: 2, shd: 12, prec: 0.333, fpr: 0.429 },
      { m: 'MFAS', dtop: 1, shd: 11, prec: 0.500, fpr: 0.107 },
      { m: 'MOC-MWFAS (Ours)', dtop: 0, shd: 7, prec: 0.625, fpr: 0.063, ours: true }
    ],
    'Road Safety': [
      { m: 'RC-Score', dtop: 3, shd: 17, prec: 0.320, fpr: 0.487 },
      { m: 'BT-Score', dtop: 0, shd: 14, prec: 0.440, fpr: 0.359 },
      { m: 'TSPRank', dtop: 4, shd: 18, prec: 0.280, fpr: 0.462 },
      { m: 'MFAS', dtop: 0, shd: 14, prec: 0.440, fpr: 0.359 },
      { m: 'MOC-MWFAS (Ours)', dtop: 1, shd: 10, prec: 0.500, fpr: 0.083, ours: true }
    ],
    'Hip Fracture': [
      { m: 'RC-Score', dtop: 1, shd: 20, prec: 0.474, fpr: 0.351 },
      { m: 'BT-Score', dtop: 0, shd: 19, prec: 0.500, fpr: 0.333 },
      { m: 'TSPRank', dtop: 6, shd: 25, prec: 0.342, fpr: 0.439 },
      { m: 'MFAS', dtop: 0, shd: 19, prec: 0.500, fpr: 0.333 },
      { m: 'MOC-MWFAS (Ours)', dtop: 1, shd: 17, prec: 0.556, fpr: 0.071, ours: true }
    ],
    Alzheimer: [
      { m: 'RC-Score', dtop: 6, shd: 18, prec: 0.419, fpr: 0.419 },
      { m: 'BT-Score', dtop: 0, shd: 12, prec: 0.613, fpr: 0.279 },
      { m: 'TSPRank', dtop: 12, shd: 20, prec: 0.355, fpr: 0.465 },
      { m: 'MFAS', dtop: 9, shd: 20, prec: 0.387, fpr: 0.442 },
      { m: 'MOC-MWFAS (Ours)', dtop: 0, shd: 16, prec: 0.640, fpr: 0.044, ours: true }
    ],
    Insurance: [
      { m: 'RC-Score', dtop: 2, shd: 123, prec: 0.257, fpr: 0.429 },
      { m: 'BT-Score', dtop: 0, shd: 123, prec: 0.269, fpr: 0.422 },
      { m: 'TSPRank', dtop: 21, shd: 144, prec: 0.144, fpr: 0.495 },
      { m: 'MFAS', dtop: 0, shd: 123, prec: 0.269, fpr: 0.422 },
      { m: 'MOC-MWFAS (Ours)', dtop: 10, shd: 66, prec: 0.309, fpr: 0.058, ours: true }
    ]
  };

  const t1Container = document.getElementById('t1-container');

  function renderTable1(net) {
    if (net !== 'All') {
      const rows = TABLE1[net];
      const bestDtop = Math.min(...rows.map((r) => r.dtop));
      const bestShd = Math.min(...rows.map((r) => r.shd));
      const bestPrec = Math.max(...rows.map((r) => r.prec));
      const bestFpr = Math.min(...rows.map((r) => r.fpr));

      t1Container.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Method (${net})</th>
              <th>D<sub>top</sub> &darr;</th>
              <th>SHD &darr;</th>
              <th>Precision &uarr;</th>
              <th>FPR &darr;</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr class="${r.ours ? 'row-ours' : ''}">
                <td>${r.m}</td>
                <td class="${r.dtop === bestDtop ? 'best' : ''}">${r.dtop}</td>
                <td class="${r.shd === bestShd ? 'best' : ''}">${r.shd}</td>
                <td class="${r.prec === bestPrec ? 'best' : ''}">${r.prec === 0.64 ? '0.64' : r.prec.toFixed(3)}</td>
                <td class="${r.fpr === bestFpr ? 'best' : ''}">${r.fpr.toFixed(3)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;
      return;
    }

    const nets = Object.keys(TABLE1);
    const methods = TABLE1.Asia.map((r) => r.m);
    const bests = {};
    nets.forEach((n) => {
      const rows = TABLE1[n];
      bests[n] = {
        dtop: Math.min(...rows.map((r) => r.dtop)),
        shd: Math.min(...rows.map((r) => r.shd)),
        prec: Math.max(...rows.map((r) => r.prec)),
        fpr: Math.min(...rows.map((r) => r.fpr))
      };
    });

    t1Container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Method</th>
            ${nets.map((n) => `<th colspan="2" style="text-align:center;">${n} (SHD / FPR)</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${methods
            .map((m, idx) => {
              const ours = idx === methods.length - 1;
              return `<tr class="${ours ? 'row-ours' : ''}">
                <td>${m}</td>
                ${nets
                  .map((n) => {
                    const r = TABLE1[n][idx];
                    return `<td class="${r.shd === bests[n].shd ? 'best' : ''}">${r.shd}</td><td class="${r.fpr === bests[n].fpr ? 'best' : ''}">${r.fpr.toFixed(3)}</td>`;
                  })
                  .join('')}
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  document.querySelectorAll('#t1-filter .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#t1-filter .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTable1(btn.dataset.net);
    });
  });
  renderTable1('Asia');

  // -----------------------------
  // 4. Tables 3 & 5 (Observational Priors)
  // -----------------------------
  const TABLE5 = {
    Asia: [
      { alg: 'NOTEARS', dtop: [5.73, 2.53, 3.97], shd: [12.27, 6.73, 16.33], rec: [0.25, 0.81, 0.36], fpr: [0.13, 0.11, 0.23] },
      { alg: 'CAM-UV', dtop: [4.40, 1.93, 4.13], shd: [10.87, 7.90, 15.63], rec: [0.18, 0.70, 0.29], fpr: [0.09, 0.11, 0.21] },
      { alg: 'GES', dtop: [2.97, 1.03, 3.23], shd: [8.30, 3.93, 9.20], rec: [0.55, 0.83, 0.51], fpr: [0.10, 0.05, 0.11] },
      { alg: 'HC', dtop: [3.30, 1.17, 3.37], shd: [8.80, 4.20, 9.63], rec: [0.53, 0.81, 0.49], fpr: [0.10, 0.06, 0.12] },
      { alg: 'DAG-GNN', dtop: [4.70, 2.77, 3.77], shd: [14.23, 8.93, 17.87], rec: [0.28, 0.78, 0.35], fpr: [0.18, 0.15, 0.26] }
    ],
    Alzheimer: [
      { alg: 'NOTEARS', dtop: [12.97, 4.37, 9.63], shd: [27.87, 15.20, 37.87], rec: [0.22, 0.75, 0.26], fpr: [0.05, 0.05, 0.11] },
      { alg: 'CAM-UV', dtop: [8.83, 2.43, 9.00], shd: [28.37, 14.03, 38.20], rec: [0.15, 0.75, 0.20], fpr: [0.04, 0.04, 0.10] },
      { alg: 'GES', dtop: [8.77, 3.87, 8.70], shd: [30.63, 16.33, 31.83], rec: [0.48, 0.76, 0.48], fpr: [0.10, 0.06, 0.10] },
      { alg: 'HC', dtop: [8.80, 3.90, 8.97], shd: [33.03, 16.53, 33.23], rec: [0.47, 0.77, 0.47], fpr: [0.11, 0.06, 0.11] },
      { alg: 'DAG-GNN', dtop: [16.43, 6.03, 11.87], shd: [53.63, 30.60, 58.60], rec: [0.13, 0.72, 0.16], fpr: [0.18, 0.13, 0.21] }
    ],
    Insurance: [
      { alg: 'NOTEARS', dtop: [30.47, 21.13, 29.03], shd: [62.27, 79.57, 84.43], rec: [0.22, 0.47, 0.24], fpr: [0.03, 0.08, 0.07] },
      { alg: 'CAM-UV', dtop: [25.87, 20.57, 26.57], shd: [69.40, 86.63, 91.10], rec: [0.11, 0.38, 0.15], fpr: [0.04, 0.08, 0.07] },
      { alg: 'GES', dtop: [22.03, 22.37, 22.07], shd: [84.70, 83.33, 84.70], rec: [0.41, 0.42, 0.41], fpr: [0.08, 0.08, 0.08] },
      { alg: 'HC', dtop: [21.60, 21.40, 21.53], shd: [86.30, 84.83, 87.67], rec: [0.42, 0.44, 0.41], fpr: [0.09, 0.09, 0.09] },
      { alg: 'DAG-GNN', dtop: [29.27, 23.40, 29.43], shd: [77.50, 94.90, 100.27], rec: [0.15, 0.40, 0.18], fpr: [0.05, 0.10, 0.09] }
    ],
    'Road Safety': [
      { alg: 'NOTEARS', dtop: [6.17, 4.83, 5.73], shd: [16.47, 15.77, 22.17], rec: [0.26, 0.56, 0.32], fpr: [0.11, 0.14, 0.19] },
      { alg: 'CAM-UV', dtop: [3.97, 2.53, 4.13], shd: [12.67, 12.37, 19.33], rec: [0.23, 0.55, 0.32], fpr: [0.05, 0.09, 0.15] },
      { alg: 'GES', dtop: [3.40, 1.87, 3.30], shd: [11.50, 11.37, 11.13], rec: [0.59, 0.60, 0.61], fpr: [0.09, 0.09, 0.09] },
      { alg: 'HC', dtop: [4.60, 1.83, 4.43], shd: [15.37, 11.13, 15.23], rec: [0.44, 0.61, 0.44], fpr: [0.12, 0.09, 0.12] },
      { alg: 'DAG-GNN', dtop: [6.93, 6.53, 5.93], shd: [21.17, 20.73, 26.73], rec: [0.12, 0.47, 0.25], fpr: [0.15, 0.19, 0.23] }
    ],
    'Hip Fracture': [
      { alg: 'NOTEARS', dtop: [5.97, 3.03, 7.83], shd: [15.53, 15.93, 28.77], rec: [0.43, 0.77, 0.42], fpr: [0.02, 0.06, 0.09] },
      { alg: 'CAM-UV', dtop: [10.13, 6.00, 8.70], shd: [24.63, 22.23, 36.47], rec: [0.15, 0.61, 0.19], fpr: [0.05, 0.08, 0.11] },
      { alg: 'GES', dtop: [10.70, 8.20, 10.87], shd: [30.10, 25.60, 30.63], rec: [0.35, 0.49, 0.34], fpr: [0.09, 0.08, 0.10] },
      { alg: 'HC', dtop: [10.80, 8.30, 10.73], shd: [31.00, 25.93, 31.07], rec: [0.34, 0.48, 0.34], fpr: [0.10, 0.08, 0.10] },
      { alg: 'DAG-GNN', dtop: [6.73, 4.70, 7.40], shd: [27.73, 24.33, 37.73], rec: [0.44, 0.74, 0.42], fpr: [0.09, 0.10, 0.14] }
    ],
    COVID: [
      { alg: 'NOTEARS', dtop: [8.17, 5.97, 9.57], shd: [26.43, 11.23, 37.10], rec: [0.28, 0.89, 0.31], fpr: [0.05, 0.05, 0.11] },
      { alg: 'CAM-UV', dtop: [8.90, 4.83, 9.43], shd: [29.23, 12.07, 40.13], rec: [0.14, 0.86, 0.19], fpr: [0.04, 0.05, 0.11] },
      { alg: 'GES', dtop: [10.07, 6.77, 10.03], shd: [33.13, 23.33, 33.17], rec: [0.37, 0.57, 0.37], fpr: [0.09, 0.07, 0.09] },
      { alg: 'HC', dtop: [10.53, 7.30, 10.30], shd: [36.23, 26.20, 35.83], rec: [0.32, 0.53, 0.33], fpr: [0.10, 0.08, 0.10] },
      { alg: 'DAG-GNN', dtop: [10.53, 6.30, 10.63], shd: [37.43, 17.03, 47.20], rec: [0.16, 0.89, 0.26], fpr: [0.09, 0.08, 0.16] }
    ]
  };

  const t5Container = document.getElementById('t5-container');

  function renderTable5(ds) {
    const rows = TABLE5[ds];
    const fmtTriplet = (arr, minimize) => {
      const target = minimize ? Math.min(...arr) : Math.max(...arr);
      return arr
        .map((v, idx) => {
          const isBest = v === target;
          const style = idx === 1 ? 'background:rgba(200,30,58,0.04);' : '';
          return `<td class="${isBest ? 'best' : ''}" style="${style}">${v.toFixed(2)}</td>`;
        })
        .join('');
    };

    t5Container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th rowspan="2">Algorithm (${ds})</th>
            <th colspan="3" style="text-align:center;">D<sub>top</sub> &darr;</th>
            <th colspan="3" style="text-align:center;">SHD &darr;</th>
            <th colspan="3" style="text-align:center;">Recall &uarr;</th>
            <th colspan="3" style="text-align:center;">FPR &darr;</th>
          </tr>
          <tr>
            <th>Obs</th><th>+Ours</th><th>+Rand</th>
            <th>Obs</th><th>+Ours</th><th>+Rand</th>
            <th>Obs</th><th>+Ours</th><th>+Rand</th>
            <th>Obs</th><th>+Ours</th><th>+Rand</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>
              <td>${r.alg}</td>
              ${fmtTriplet(r.dtop, true)}
              ${fmtTriplet(r.shd, true)}
              ${fmtTriplet(r.rec, false)}
              ${fmtTriplet(r.fpr, true)}
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  document.querySelectorAll('#t5-filter .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#t5-filter .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTable5(btn.dataset.ds);
    });
  });
  renderTable5('Asia');

  // -----------------------------
  // 5. Table 2 (Ablation)
  // -----------------------------
  const TABLE2 = [
    { m: 'Full MOC (P1+P2+P3)', asia: [7, 0.083], alz: [16, 0.044], ins: [66, 0.058], ours: true },
    { m: 'GO + Greedy', asia: [11, 0.104], alz: [24, 0.077], ins: [64, 0.030] },
    { m: 'P1 + Greedy', asia: [12, 0.125], alz: [23, 0.099], ins: [120, 0.134] },
    { m: 'P1 + P2 + Greedy', asia: [7, 0.083], alz: [16, 0.044], ins: [65, 0.056] },
    { m: 'P1 + P3', asia: [12, 0.125], alz: [23, 0.099], ins: [118, 0.130] },
    { m: 'GO + P3', asia: [11, 0.104], alz: [24, 0.077], ins: [64, 0.030] }
  ];

  document.getElementById('t2-container').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th rowspan="2">Method</th>
          <th colspan="2" style="text-align:center;">Asia</th>
          <th colspan="2" style="text-align:center;">Alzheimer</th>
          <th colspan="2" style="text-align:center;">Insurance</th>
        </tr>
        <tr>
          <th>SHD &darr;</th><th>FPR &darr;</th>
          <th>SHD &darr;</th><th>FPR &darr;</th>
          <th>SHD &darr;</th><th>FPR &darr;</th>
        </tr>
      </thead>
      <tbody>
        ${TABLE2.map(
          (r) => `
          <tr class="${r.ours ? 'row-ours' : ''}">
            <td>${r.m}</td>
            <td class="${r.asia[0] === 7 ? 'best' : ''}">${r.asia[0]}</td>
            <td class="${r.asia[1] === 0.083 ? 'best' : ''}">${r.asia[1].toFixed(3)}</td>
            <td class="${r.alz[0] === 16 ? 'best' : ''}">${r.alz[0]}</td>
            <td class="${r.alz[1] === 0.044 ? 'best' : ''}">${r.alz[1].toFixed(3)}</td>
            <td class="${r.ins[0] === 64 ? 'best' : ''}">${r.ins[0]}</td>
            <td class="${r.ins[1] === 0.030 ? 'best' : ''}">${r.ins[1].toFixed(3)}</td>
          </tr>`
        ).join('')}
      </tbody>
    </table>
  `;

  // -----------------------------
  // 6. Real-World Human Study
  // -----------------------------
  const HUMAN_STUDIES = {
    asia: {
      title: 'Asia Network (8 nodes, 8 directed edges)',
      subtitle: 'Mean R^2 = 0.553, Median = 0.557 across 37 participants — MOC sharply reduces structural deviation (SHD) and false positives (FPR).',
      panels: [
        { src: 'assets/r2_human_asia_hist.png', cap: '(a) Internal self-consistency R^2 across 37 respondents (Mean = 0.553, Median = 0.557).' },
        { src: 'assets/asia_human_shd.png', cap: '(b) Per-respondent SHD distribution on Asia: MOC shifts noticeably lower than all baselines.' },
        { src: 'assets/asia_human_fpr.png', cap: '(c) Per-respondent FPR distribution on Asia: MOC stays near ~0.18 vs. ~0.43–0.50 for baselines.' }
      ]
    },
    roadsafety: {
      title: 'Road Safety Network (10 nodes, 11 directed edges)',
      subtitle: 'Mean R^2 = 0.596, Median = 0.615 across 37 participants — consistent gains in SHD and FPR over global-ranking baselines.',
      panels: [
        { src: 'assets/r2_human_road_safety_hist.png', cap: '(a) Internal self-consistency R^2 on Road Safety (Mean = 0.596, Median = 0.615).' },
        { src: 'assets/roadsafety_human_shd.png', cap: '(b) Per-respondent SHD distribution on Road Safety across all five methods.' },
        { src: 'assets/roadsafety_human_fpr.png', cap: '(c) Per-respondent FPR distribution on Road Safety: MOC avoids spurious dense edges.' }
      ]
    }
  };

  function renderHumanStudy(key) {
    const s = HUMAN_STUDIES[key];
    document.getElementById('human-title').textContent = s.title;
    document.getElementById('human-subtitle').innerHTML = s.subtitle.replace(/R\^2/g, 'R<sup>2</sup>');
    document.getElementById('human-triptych').innerHTML = s.panels
      .map(
        (p) => `
      <div class="figure-card" style="padding:10px;">
        <img src="${p.src}" loading="lazy" decoding="async" alt="${p.cap}" class="figure-zoomable" data-caption="${p.cap}" />
        <p class="figure-caption">${p.cap.replace(/R\^2/g, 'R<sup>2</sup>')}</p>
      </div>`
      )
      .join('');
    bindZoomables(document.getElementById('human-triptych'));
  }

  document.querySelectorAll('#human-filter .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#human-filter .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderHumanStudy(btn.dataset.study);
    });
  });
  // -----------------------------
  // 7. Lightbox Zoom
  // -----------------------------
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCap = document.getElementById('lightbox-caption');

  function bindZoomables(scope) {
    scope.querySelectorAll('.figure-zoomable').forEach((img) => {
      let trigger = img.closest('a');
      if (!trigger) {
        trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'figure-trigger';
        img.replaceWith(trigger);
        trigger.append(img);
      }
      trigger.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        lightbox.classList.toggle('wide-figure', trigger.classList.contains('framework-image') || Boolean(img.closest('#overview')));
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightboxCap.textContent = img.dataset.caption || img.alt || '';
        lightbox.showModal();
      });
    });
  }
  bindZoomables(document);
  renderHumanStudy('asia');

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close();
  });

  // -----------------------------
  // 8. Poster QR Code & BibTeX
  // -----------------------------
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  const qrInput = document.getElementById('qr-url-input');
  const qrPreview = document.getElementById('qr-preview');

  function updateQR() {
    const url = (qrInput.value || '').trim() || 'https://yuantaowei.github.io/MOC-NeurIPS2026/';
    try {
      qrPreview.innerHTML = window.MOCQR.toSVG(url, { sizePx: 220, quietZone: 4, fg: '#0f172a', bg: '#ffffff' });
    } catch (err) {
      qrPreview.textContent = 'URL too long for QR code.';
    }
  }
  updateQR();

  document.getElementById('qr-update-btn').addEventListener('click', () => {
    updateQR();
    showToast('Poster QR code updated');
  });

  document.getElementById('qr-dl-svg').addEventListener('click', () => {
    const url = (qrInput.value || '').trim() || 'https://yuantaowei.github.io/MOC-NeurIPS2026/';
    const svg = window.MOCQR.toSVG(url, { sizePx: 1024, quietZone: 4, fg: '#0f172a', bg: '#ffffff' });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'moc-neurips2026-qr.svg';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Downloaded SVG QR code');
  });

  document.getElementById('qr-dl-png').addEventListener('click', () => {
    const url = (qrInput.value || '').trim() || 'https://yuantaowei.github.io/MOC-NeurIPS2026/';
    const qr = window.MOCQR.encodeQR(url);
    const quiet = 4;
    const dim = qr.size + quiet * 2;
    const scale = Math.floor(1024 / dim);
    const canvasSize = dim * scale;
    const canvas = document.createElement('canvas');
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasSize, canvasSize);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    canvas.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'moc-neurips2026-qr.png';
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Downloaded 1024px PNG QR code');
    }, 'image/png');
  });

  document.getElementById('copy-bibtex-btn').addEventListener('click', async () => {
    const text = document.getElementById('bibtex-code').textContent;
    try {
      await navigator.clipboard.writeText(text);
      showToast('BibTeX copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('BibTeX copied');
    }
  });
})();
