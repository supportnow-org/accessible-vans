/* ──────────────────────────────────────────────────────────────
   SupportNow · Accessible Vans — Find your van
   Wizard, results rendering, and the Formspree handoff.

   The plan is computed and shown in the browser no matter what
   happens on the network. Formspree is a copy of the lead, never
   the thing standing between a family and their answer.
   ────────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  /* ── Configure ──────────────────────────────────────────────
     Paste the Formspree form id here. Until it is set, submissions
     are logged to the console and everything else works normally.
     ────────────────────────────────────────────────────────── */
  var FORMSPREE_ENDPOINT = 'https://formspree.io/f/YOUR_FORM_ID';

  /* Send the answers even when a family skips the contact step.
     Nothing identifying is included in that case. */
  var SEND_ANONYMOUS = true;

  var E = VanEngine;
  var STEPS = E.STEPS;
  var CONTACT_STEP = STEPS.length;          /* second to last */
  var RESULT_STEP = STEPS.length + 1;       /* last */
  var TOTAL_STEPS = STEPS.length + 1;       /* what the family sees in the counter */

  var answers = {};
  var contact = {};
  var current = 0;
  var submitted = false;
  var plan = null;

  var card = document.getElementById('stepCard');
  var results = document.getElementById('results');
  var progressWrap = document.getElementById('progressWrap');
  var progressLabel = document.getElementById('progressLabel');
  var progressCount = document.getElementById('progressCount');
  var progressFill = document.getElementById('progressFill');

  /* ── Small helpers ──────────────────────────────────────── */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function visibleQuestions(step) {
    return step.questions.filter(function (q) { return !q.showIf || q.showIf(answers); });
  }

  function stepIsComplete(step) {
    return visibleQuestions(step).every(function (q) {
      if (q.optional) return true;
      var v = answers[q.id];
      return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null;
    });
  }

  function scrollToCard() {
    var top = card.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  /* ── Progress ───────────────────────────────────────────── */

  function renderProgress() {
    if (current >= RESULT_STEP) { progressWrap.hidden = true; return; }
    progressWrap.hidden = false;

    var label = current < STEPS.length ? STEPS[current].eyebrow : 'Where to send it';
    progressLabel.textContent = label;
    progressCount.textContent = 'Step ' + (current + 1) + ' of ' + TOTAL_STEPS;
    progressFill.style.width = ((current + 1) / TOTAL_STEPS * 100) + '%';
  }

  /* ── Question steps ─────────────────────────────────────── */

  function renderStep() {
    var step = STEPS[current];
    var qs = visibleQuestions(step);

    var html = '' +
      '<span class="eyebrow"><i class="fa-solid fa-circle-dot"></i> ' + esc(step.eyebrow) + '</span>' +
      '<h2 class="text-balance">' + esc(step.title) + '</h2>' +
      '<p class="step-sub">' + esc(step.sub) + '</p>';

    qs.forEach(function (q) {
      html += '<div class="q" data-q="' + q.id + '">';
      html += '<p class="q-label">' + esc(q.label) +
        (q.optional ? '<span class="q-optional">Optional</span>' : '') + '</p>';
      if (q.help) html += '<p class="q-help">' + esc(q.help) + '</p>';
      html += '<div class="opts' + (q.columns === 2 ? ' two' : '') + '" role="group">';

      q.options.forEach(function (o, i) {
        var selected = q.type === 'multi'
          ? (answers[q.id] || []).indexOf(o.value) > -1
          : answers[q.id] === o.value;
        html += '' +
          '<button type="button" class="opt' + (q.type === 'multi' ? ' multi' : '') + (selected ? ' is-on' : '') + '" ' +
          'data-q="' + q.id + '" data-v="' + esc(o.value) + '" data-type="' + q.type + '" ' +
          'aria-pressed="' + selected + '" data-index="' + i + '">' +
          '<span class="mark"><i class="fa-solid fa-check"></i></span>' +
          '<span class="opt-text"><span class="opt-label">' + esc(o.label) + '</span>' +
          (o.note ? '<span class="opt-note">' + esc(o.note) + '</span>' : '') + '</span>' +
          '</button>';
      });

      html += '</div></div>';
    });

    html += '<p class="step-error" id="stepError">Pick an answer for each question above so the plan comes out right.</p>';
    html += '' +
      '<div class="step-nav">' +
        (current === 0
          ? '<a href="index.html" class="back-link"><i class="fa-solid fa-arrow-left"></i> Back to Accessible Vans</a>'
          : '<button type="button" class="back-link" id="backBtn"><i class="fa-solid fa-arrow-left"></i> Back</button>') +
        '<div class="d-flex align-items-center gap-3">' +
          '<span class="kbd-hint d-none d-md-inline">Press <span class="kbd">1</span> to <span class="kbd">' + Math.min(9, qs[0].options.length) + '</span> to answer</span>' +
          '<button type="button" class="btn btn-brand" id="nextBtn">Continue →</button>' +
        '</div>' +
      '</div>';

    card.innerHTML = html;
    card.hidden = false;
    results.hidden = true;
    wireStep();
  }

  function wireStep() {
    card.querySelectorAll('.opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var qid = btn.dataset.q, val = btn.dataset.v;

        if (btn.dataset.type === 'multi') {
          var list = answers[qid] ? answers[qid].slice() : [];
          var at = list.indexOf(val);
          if (at > -1) list.splice(at, 1); else list.push(val);
          answers[qid] = list;
          btn.classList.toggle('is-on');
          btn.setAttribute('aria-pressed', String(at === -1));
        } else {
          answers[qid] = val;
          card.querySelectorAll('.opt[data-q="' + qid + '"]').forEach(function (sib) {
            var on = sib === btn;
            sib.classList.toggle('is-on', on);
            sib.setAttribute('aria-pressed', String(on));
          });
          /* A conditional question may have just appeared or disappeared. */
          var visibleNow = visibleQuestions(STEPS[current]).map(function (q) { return q.id; });
          var renderedNow = Array.prototype.map.call(card.querySelectorAll('.q'), function (el) { return el.dataset.q; });
          if (visibleNow.join() !== renderedNow.join()) { renderStep(); return; }
        }
        document.getElementById('stepError').classList.remove('show');
      });
    });

    var back = document.getElementById('backBtn');
    if (back) back.addEventListener('click', function () { goTo(current - 1); });
    document.getElementById('nextBtn').addEventListener('click', advance);
  }

  function advance() {
    if (!stepIsComplete(STEPS[current])) {
      document.getElementById('stepError').classList.add('show');
      return;
    }
    goTo(current + 1);
  }

  /* ── Contact step ───────────────────────────────────────── */

  function renderContact() {
    plan = E.recommend(answers);

    var headline = plan.impossible
      ? 'Your plan is ready'
      : 'Your plan is ready: ' + plan.configMeta.short;

    card.innerHTML = '' +
      '<span class="eyebrow"><i class="fa-solid fa-envelope-open-text"></i> Where to send it</span>' +
      '<h2 class="text-balance">' + esc(headline) + '</h2>' +
      '<p class="step-sub">Tell us where to send a copy and we will email you this plan, the price breakdown, and the questions to ask a dealer, so you have it on your phone when you are standing on the lot.</p>' +

      '<div class="row g-3">' +
        '<div class="col-md-6"><div class="field">' +
          '<label class="field-label" for="cName">Your name</label>' +
          '<input type="text" id="cName" autocomplete="name" placeholder="Maria Alcantara">' +
        '</div></div>' +
        '<div class="col-md-6"><div class="field">' +
          '<label class="field-label" for="cEmail">Email</label>' +
          '<input type="email" id="cEmail" autocomplete="email" placeholder="you@email.com">' +
        '</div></div>' +
        '<div class="col-md-6"><div class="field">' +
          '<label class="field-label" for="cPhone">Mobile <span class="opt-note d-inline">(optional)</span></label>' +
          '<input type="tel" id="cPhone" autocomplete="tel" placeholder="(808) 555-0134">' +
          '<p class="field-note">Only if you want a real person to walk you through it.</p>' +
        '</div></div>' +
        '<div class="col-md-6"><div class="field">' +
          '<label class="field-label" for="cZip">ZIP code <span class="opt-note d-inline">(optional)</span></label>' +
          '<input type="text" id="cZip" inputmode="numeric" autocomplete="postal-code" placeholder="96734" maxlength="10">' +
          '<p class="field-note">So we can point you at mobility dealers near you.</p>' +
        '</div></div>' +
      '</div>' +

      '<div class="honeypot"><label>Leave this empty<input type="text" id="cTrap" tabindex="-1" autocomplete="off"></label></div>' +

      '<div class="privacy-line">' +
        '<i class="fa-solid fa-lock"></i>' +
        '<span>We use this to send your plan and to follow up if you want help. We do not sell it, and we do not hand it to a dealer.</span>' +
      '</div>' +

      '<p class="step-error" id="stepError">Add an email address, or skip and go straight to your plan.</p>' +

      '<div class="step-nav">' +
        '<button type="button" class="back-link" id="backBtn"><i class="fa-solid fa-arrow-left"></i> Back</button>' +
        '<button type="button" class="btn btn-brand" id="nextBtn">Show my plan →</button>' +
      '</div>' +
      '<div class="skip-row"><button type="button" class="skip-link" id="skipBtn">Skip this and just show my results</button></div>';

    card.hidden = false;
    results.hidden = true;

    document.getElementById('backBtn').addEventListener('click', function () { goTo(current - 1); });
    document.getElementById('skipBtn').addEventListener('click', function () {
      contact = { skipped: true };
      if (SEND_ANONYMOUS) send(false);
      goTo(RESULT_STEP);
    });
    document.getElementById('nextBtn').addEventListener('click', function () {
      var email = document.getElementById('cEmail').value.trim();
      var trap = document.getElementById('cTrap').value;
      if (!email || email.indexOf('@') < 1 || email.indexOf('.') < 0) {
        document.getElementById('cEmail').classList.add('is-bad');
        document.getElementById('stepError').classList.add('show');
        return;
      }
      contact = {
        name: document.getElementById('cName').value.trim(),
        email: email,
        phone: document.getElementById('cPhone').value.trim(),
        zip: document.getElementById('cZip').value.trim(),
        trap: trap,
        skipped: false
      };
      if (!trap) send(true);
      goTo(RESULT_STEP);
    });
  }

  /* ── Results ────────────────────────────────────────────── */

  function renderResults() {
    if (!plan) plan = E.recommend(answers);
    card.hidden = true;
    results.hidden = false;
    results.innerHTML = plan.impossible ? impossibleHtml() : planHtml();
    wireResults();
  }

  function impossibleHtml() {
    return '' +
      '<div class="result-head">' +
        '<span class="eyebrow rose"><i class="fa-solid fa-user-doctor"></i> This one needs a person</span>' +
        '<h2 class="text-balance">Your answers pull in two directions at once</h2>' +
        '<p>That is not a dead end, it just means the tradeoff is a real one and it should be made by someone who can hear the whole story.</p>' +
      '</div>' +
      '<div class="pick"><div class="pick-body">' +
        '<p class="lede">Here is what ruled each setup out. Bring this list to the call and it will save you an hour.</p>' +
        '<ul class="out-list">' +
        Object.keys(plan.blockers).map(function (key) {
          if (!plan.blockers[key].length) return '';
          return '<li><i class="fa-solid fa-circle-xmark"></i><span><b>' + esc(E.CONFIGS[key].short) + '</b>' + esc(plan.blockers[key][0]) + '</span></li>';
        }).join('') +
        '</ul>' +
      '</div></div>' +
      finalCtaHtml();
  }

  function planHtml() {
    var b = plan.budget;
    var cfg = plan.configMeta;
    var html = '';

    html += '' +
      '<div class="result-head">' +
        '<span class="eyebrow give"><i class="fa-solid fa-clipboard-check"></i> Your plan</span>' +
        '<h2 class="text-balance">Here is the van that fits your family</h2>' +
        '<p>Built from your ' + E.summarize(answers).length + ' answers. Every line below traces back to something you told us.</p>' +
      '</div>';

    plan.tradeoffs.forEach(function (t) {
      html += '<div class="tradeoff"><b>One thing has to give.</b> ' + esc(t) + '</div>';
    });

    /* Primary recommendation */
    html += '' +
      '<div class="pick">' +
        '<div class="pick-top">' +
          '<div class="pick-ic"><i class="fa-solid ' + cfg.icon + '"></i></div>' +
          '<div>' +
            '<div class="pick-kicker">Start here</div>' +
            '<h3>' + esc(cfg.name) + '</h3>' +
            '<p class="pick-tagline">' + esc(cfg.tagline) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="pick-body">' +
          '<p class="lede">' + esc(cfg.blurb) + '</p>' +
          '<p class="why-head">Why this one, for you</p>' +
          '<ul class="why-list">' +
            plan.why.map(function (r) {
              return '<li><i class="fa-solid fa-circle-check"></i>' + esc(r.text) + '</li>';
            }).join('') +
          '</ul>' +
          '<div class="watch">' +
            '<h4><i class="fa-solid fa-triangle-exclamation"></i> Know this going in</h4>' +
            '<ul>' + cfg.cautions.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
          '</div>' +
        '</div>' +
      '</div>';

    /* How to buy it */
    html += '' +
      '<div class="pick">' +
        '<div class="pick-top" style="background:linear-gradient(135deg,var(--give-tint) 0%,#fff 100%)">' +
          '<div class="pick-ic" style="background:var(--give);box-shadow:0 12px 26px -12px rgba(5,150,105,.8)"><i class="fa-solid fa-cart-shopping"></i></div>' +
          '<div>' +
            '<div class="pick-kicker" style="color:var(--give-dark)">How to buy it</div>' +
            '<h3>' + esc(plan.path.name) + '</h3>' +
          '</div>' +
        '</div>' +
        '<div class="pick-body">' +
          '<p class="lede">' + esc(plan.path.blurb) + '</p>' +
          (plan.pathWhy.length
            ? '<p class="why-head">Why this route</p><ul class="why-list">' +
              plan.pathWhy.map(function (r) { return '<li><i class="fa-solid fa-circle-check"></i>' + esc(r.text) + '</li>'; }).join('') +
              '</ul>'
            : '') +
        '</div>' +
      '</div>';

    /* The money. Three honest versions, depending on whether they need one. */
    var goalHead, goalBig, goalSub;
    if (b.tier === 'covered') {
      goalHead = 'You may not need a fundraiser';
      goalBig = 'You are covered';
      goalSub = 'The ' + esc(b.contributionLabel) + ' your family can put in covers this whole range. ' +
        'We would rather tell you that than take you through a fundraiser you do not need. Get quotes, and if the real number comes in higher than what is below, come back and we will help you raise the difference.';
    } else if (b.tier === 'cushion') {
      goalHead = 'Your fundraising goal';
      goalBig = E.money(b.suggested);
      goalSub = 'Here is the honest version. What your family can put in already covers the low end of this range, so if you find the right van at the right price you may not need to raise much at all. ' +
        'Set a goal around ' + E.money(b.suggested) + ' as a cushion, because most families land in the middle of a range rather than the bottom of it. Your full gap runs ' + E.money(b.goalLow) + ' to ' + E.money(b.goalHigh) + '.';
    } else {
      goalHead = 'Your fundraising goal';
      goalBig = E.money(b.suggested);
      goalSub = 'Your full gap works out to ' + E.money(b.goalLow) + ' to ' + E.money(b.goalHigh) +
        ' after the ' + esc(b.contributionLabel) + ' your family can put in. ' +
        'Aiming near the low end gets you into a van. You can always raise the goal once you have a quote in hand.';
    }

    html += '' +
      '<div class="goal-card">' +
        '<span class="eyebrow give"><i class="fa-solid fa-bullseye"></i> ' + goalHead + '</span>' +
        '<div class="goal-big"' + (b.tier === 'covered' ? ' style="font-size:clamp(1.9rem,4vw,2.6rem)"' : '') + '>' + goalBig + '</div>' +
        '<p class="goal-sub">' + goalSub + '</p>' +
        '<table class="budget">' +
          b.lines.map(function (l) {
            var amt = l.credit
              ? '-' + E.money(Math.abs(l.low))
              : (l.low === l.high ? E.money(l.low) : E.money(l.low) + ' to ' + E.money(l.high));
            return '<tr' + (l.credit ? ' class="credit"' : '') + '>' +
              '<td>' + esc(l.label) + (l.note ? '<span class="line-note">' + esc(l.note) + '</span>' : '') + '</td>' +
              '<td class="amt">' + amt + '</td></tr>';
          }).join('') +
          '<tr><td>What your family can put in</td><td class="amt">' +
            (b.contribution > 0 ? '-' + E.money(b.contribution) : E.money(0)) + '</td></tr>' +
          '<tr class="total"><td>What to raise</td><td class="amt">' + E.money(b.goalLow) + ' to ' + E.money(b.goalHigh) + '</td></tr>' +
        '</table>' +
        '<div class="d-flex flex-wrap gap-3 mt-4 no-print">' +
          (b.tier === 'covered'
            ? '<a href="https://www.supportnow.org/book-with-abby" class="btn btn-give">Talk it through with someone →</a>'
            : '<a href="start-fundraiser.html?goal=' + b.suggested + '&amp;setup=' + plan.config + '&amp;path=' + plan.path.key + '" class="btn btn-give">Start a fundraiser for ' + E.money(b.suggested) + ' →</a>') +
          '<button type="button" class="btn btn-ghost" id="printBtn"><i class="fa-solid fa-print me-2"></i>Print or save this plan</button>' +
        '</div>' +
      '</div>';

    /* Runner up and ruled out */
    html += '<div class="row g-3">';
    if (plan.runnerUp) {
      html += '' +
        '<div class="col-lg-6"><div class="side-card">' +
          '<span class="eyebrow"><i class="fa-solid fa-scale-unbalanced"></i> Worth a look</span>' +
          '<h4 class="mt-2">' + esc(plan.runnerUp.config.name) + '</h4>' +
          '<p class="mb-2">' + esc(plan.runnerUp.config.role) + '. ' + esc(plan.runnerUp.deltaText) + '</p>' +
          (plan.runnerUp.why.length
            ? '<p class="why-head mt-3">What it gives you that our pick does not</p>' +
              '<ul class="why-list">' +
                plan.runnerUp.why.map(function (r) { return '<li><i class="fa-solid fa-plus"></i>' + esc(r.text) + '</li>'; }).join('') +
              '</ul>'
            : '<p class="mb-0" style="font-size:14.5px;color:var(--secondary)">It came close on every point that matters to you. If a dealer has one on the lot at the right price, it is a fair swap.</p>') +
        '</div></div>';
    }
    if (plan.ruledOut.length) {
      html += '' +
        '<div class="col-lg-6"><div class="side-card">' +
          '<span class="eyebrow"><i class="fa-solid fa-ban"></i> Not for your family</span>' +
          '<p class="mt-2 mb-3">Cross these off. Knowing what not to shop for is half the work.</p>' +
          '<ul class="out-list">' +
            plan.ruledOut.map(function (o) {
              return '<li><i class="fa-solid fa-circle-xmark"></i><span><b>' + esc(o.config.short) + '</b>' + esc(o.reason) + '</span></li>';
            }).join('') +
          '</ul>' +
        '</div></div>';
    }
    html += '</div>';

    /* Heads up notes */
    if (plan.notes.length) {
      html += '' +
        '<div class="note-band mt-3">' +
          '<h4><i class="fa-solid fa-lightbulb"></i> Heads up, based on what you told us</h4>' +
          '<ul>' + plan.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
        '</div>';
    }

    /* Next moves */
    html += '' +
      '<div class="sec-title"><i class="fa-solid fa-list-check" style="color:var(--brand)"></i><h3>Your next moves</h3></div>' +
      '<div class="side-card"><ul class="move-list">' +
        plan.moves.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') +
      '</ul></div>';

    /* Funding */
    html += '' +
      '<div class="sec-title"><i class="fa-solid fa-hand-holding-dollar" style="color:var(--give)"></i><h3>Money that is not your fundraiser</h3></div>' +
      '<div class="side-card">' +
        '<p class="mb-3" style="font-size:14.5px;color:var(--secondary)">Every dollar from one of these is a dollar you do not have to ask for. Work the list from the top.</p>' +
        plan.funding.map(function (f) {
          return '<div class="fund-item">' +
            '<div class="ic"><i class="fa-solid fa-check"></i></div>' +
            '<div><h4>' + esc(f.title) + '</h4><p>' + esc(f.body) + '</p></div></div>';
        }).join('') +
      '</div>';

    /* Capture, only for families who skipped */
    if (contact.skipped) {
      html += '' +
        '<div class="capture mt-4 no-print" id="capture">' +
          '<h4>Want this plan in your inbox?</h4>' +
          '<p>No pitch. Just your plan, your number, and the questions to ask, so you have it when you are on a lot.</p>' +
          '<form id="captureForm">' +
            '<input type="email" id="captureEmail" placeholder="you@email.com" aria-label="Email address" required>' +
            '<button type="submit" class="btn btn-brand">Email it to me</button>' +
          '</form>' +
        '</div>';
    }

    /* Rule trace: the deterministic part, shown openly */
    html += traceHtml();

    /* Change answers */
    html += '' +
      '<div class="d-flex flex-wrap gap-3 justify-content-center mt-4 no-print">' +
        '<button type="button" class="btn btn-ghost" id="editBtn"><i class="fa-solid fa-rotate-left me-2"></i>Change an answer</button>' +
        '<button type="button" class="btn btn-ghost" id="restartBtn">Start over</button>' +
      '</div>';

    html += finalCtaHtml();
    return html;
  }

  function traceHtml() {
    var chips = Object.keys(plan.scores).map(function (k) {
      var out = plan.ruledOut.some(function (o) { return o.key === k; });
      var cls = out ? 'out' : (k === plan.config ? 'win' : '');
      return '<span class="score-chip ' + cls + '">' + esc(E.CONFIGS[k].short) + ': ' + plan.scores[k] + '</span>';
    }).join('');

    return '' +
      '<details class="trace no-print">' +
        '<summary><i class="fa-solid fa-chevron-right chev"></i> Show exactly how this was decided</summary>' +
        '<div class="trace-body">' +
          '<p style="font-size:14.5px;color:var(--secondary)">No guessing and no AI in the loop. Your answers fire a fixed set of rules, each rule moves a score or rules an option out, and the highest surviving score wins. Ties go to the cheaper option. Put in the same answers tomorrow and you get this same page.</p>' +
          '<div class="score-row">' + chips + '</div>' +
          '<p class="why-head mt-4">Rules that fired</p>' +
          plan.trace.configs.map(function (t) {
            var moves = Object.keys(t.add).map(function (k) {
              return E.CONFIGS[k].short + ' ' + (t.add[k] > 0 ? '+' : '') + t.add[k];
            }).concat(t.out.map(function (k) { return E.CONFIGS[k].short + ' ruled out'; })).join(' · ');
            return '<div class="trace-row"><span class="trace-id">' + esc(t.id) + '</span><span>' + esc(moves) + '</span></div>';
          }).join('') +
          '<p class="why-head mt-4">Rules that picked new, used, or convert</p>' +
          (plan.trace.paths.length
            ? plan.trace.paths.map(function (t) {
                var moves = Object.keys(t.add).map(function (k) {
                  return k + ' ' + (t.add[k] > 0 ? '+' : '') + t.add[k];
                }).join(' · ');
                return '<div class="trace-row"><span class="trace-id">' + esc(t.id) + '</span><span>' + esc(moves) + '</span></div>';
              }).join('')
            : '<div class="trace-row"><span>This setup is equipment rather than a conversion, so the buying route follows directly from whether you already own a vehicle.</span></div>') +
          '<p class="why-head mt-4">Your answers</p>' +
          E.summarize(answers).map(function (s) {
            return '<div class="trace-row"><span class="trace-id">' + esc(s.id) + '</span><span>' + esc(s.answer) + '</span></div>';
          }).join('') +
        '</div>' +
      '</details>';
  }

  function finalCtaHtml() {
    return '' +
      '<div class="final no-print">' +
        '<h3 class="text-balance">You do not have to figure the money out alone</h3>' +
        '<p>The families who get their van are not the ones with the most money. They are the ones who let their people in on something that matters.</p>' +
        '<div class="d-flex flex-wrap gap-3 justify-content-center">' +
          '<a href="start-fundraiser.html" class="btn btn-white btn-lg-x">Start Fundraising →</a>' +
          '<a href="https://www.supportnow.org/book-with-abby" class="btn btn-lg-x" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.4)">Get 1-on-1 Help</a>' +
        '</div>' +
      '</div>';
  }

  function wireResults() {
    var printBtn = document.getElementById('printBtn');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

    var editBtn = document.getElementById('editBtn');
    if (editBtn) editBtn.addEventListener('click', function () { goTo(0); });

    var restartBtn = document.getElementById('restartBtn');
    if (restartBtn) restartBtn.addEventListener('click', function () {
      answers = {}; contact = {}; plan = null; submitted = false;
      goTo(0);
    });

    var captureForm = document.getElementById('captureForm');
    if (captureForm) captureForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = document.getElementById('captureEmail').value.trim();
      if (!email || email.indexOf('@') < 1) return;
      contact = { email: email, skipped: false, source: 'results page' };
      submitted = false;
      send(true);
      document.getElementById('capture').innerHTML =
        '<div class="done"><i class="fa-solid fa-circle-check"></i> On its way to ' + esc(email) + '. Check your spam folder if it hides.</div>';
    });
  }

  /* ── Formspree ──────────────────────────────────────────── */

  function payload(withContact) {
    var data = {
      _subject: withContact
        ? 'Van planner lead: ' + (contact.name || contact.email || 'no name')
        : 'Van planner completed (no contact details)',
      lead: withContact ? 'yes' : 'skipped',
      name: withContact ? (contact.name || '') : '',
      email: withContact ? (contact.email || '') : '',
      phone: withContact ? (contact.phone || '') : '',
      zip: withContact ? (contact.zip || '') : ''
    };

    if (plan && !plan.impossible) {
      data.recommended_setup = plan.configMeta.name;
      data.recommended_setup_id = plan.config;
      data.buying_route = plan.path.name;
      data.buying_route_id = plan.path.key;
      data.suggested_goal = E.money(plan.budget.suggested);
      data.cost_range = E.money(plan.budget.totalLow) + ' to ' + E.money(plan.budget.totalHigh);
      data.raise_range = E.money(plan.budget.goalLow) + ' to ' + E.money(plan.budget.goalHigh);
      data.runner_up = plan.runnerUp ? plan.runnerUp.config.name : 'none';
    } else {
      data.recommended_setup = 'No configuration survived. Needs a conversation.';
    }

    E.summarize(answers).forEach(function (s) { data['q_' + s.id] = s.answer; });
    return data;
  }

  function send(withContact) {
    if (submitted) return;
    submitted = true;
    var body = payload(withContact);

    if (FORMSPREE_ENDPOINT.indexOf('YOUR_FORM_ID') > -1) {
      console.info('[find-your-van] Formspree endpoint not set. Would have sent:', body);
      return;
    }

    fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }).catch(function (err) {
      /* The family already has their plan. A failed POST is our problem, not theirs. */
      console.warn('[find-your-van] Formspree submission failed:', err);
    });
  }

  /* ── Navigation ─────────────────────────────────────────── */

  function goTo(index) {
    current = Math.max(0, Math.min(index, RESULT_STEP));
    /* The pitch earns its space once. After that the family is here to answer. */
    document.getElementById('hero').hidden = current > 0;
    renderProgress();
    if (current < STEPS.length) renderStep();
    else if (current === CONTACT_STEP) renderContact();
    else renderResults();
    scrollToCard();
  }

  /* Number keys answer the first unanswered question on the step. */
  document.addEventListener('keydown', function (e) {
    if (current >= CONTACT_STEP) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;

    if (e.key === 'Enter') { e.preventDefault(); advance(); return; }

    var n = parseInt(e.key, 10);
    if (!n || n < 1 || n > 9) return;

    var groups = card.querySelectorAll('.q');
    for (var i = 0; i < groups.length; i++) {
      var qid = groups[i].dataset.q;
      var isMulti = groups[i].querySelector('.opt').dataset.type === 'multi';
      var answered = isMulti ? (answers[qid] || []).length > 0 : answers[qid] !== undefined;
      if (answered && i < groups.length - 1) continue;
      var target = groups[i].querySelector('.opt[data-index="' + (n - 1) + '"]');
      if (target) { e.preventDefault(); target.click(); }
      return;
    }
  });

  goTo(0);
})();
