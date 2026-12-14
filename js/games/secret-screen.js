import { div, h3, p, span } from '../core/dom.js';
import { holdReveal, liveRegion } from '../ui/game-kit.js';

// Shared screens for the secret-role games (agent, santa, werewolf, spy). Classes: .role-screen, .role-badge, .role-card,
// .role-secret, .hold-out (css/app.css). Each game keeps its own `<type>-` classes for the look of its own parts.

// The big emoji at the top of a role screen.
export function roleBadge(glyph) {
  return span({ class: 'role-badge', 'aria-hidden': 'true' }, glyph);
}

// "No secret yet" / "the host has not dealt" note: badge, title, muted line. extra: { top, bottom }: a node, an array of nodes or null,
// `top` between the title and the line, `bottom` after it.
export function secretNote(root, { type, glyph, title, sub, extra = {} }) {
  const box = div(`stack center role-screen ${type}-screen`);
  box.append(roleBadge(glyph), h3(`${type}-greeting`, title), ...[extra.top ?? []].flat(), p('muted', sub), ...[extra.bottom ?? []].flat());
  root.replaceChildren(box);
  return () => {};
}

// Guest reveal: badge, greeting, hold-to-reveal card, the "Keep it secret!" line, live region. Saves { s: 1 } once the secret has been seen.
// extra: { top, bottom } nodes: `top` sits under the greeting, `bottom` after the secret line.
// STR needs hold, holding, showFive and secret. The secret shows in `.${type}-out`.
export function secretReveal(root, ctx, { type, glyph, greeting, secret, extra = {}, STR }) {
  let state = ctx.state ?? {};
  const abort = new AbortController();
  const live = liveRegion();
  const out = p(`hold-out ${type}-out`);

  const { pad, peek } = holdReveal({
    name: type,
    hold: STR.hold,
    holding: STR.holding,
    peek: STR.showFive,
    output: out,
    inClass: 'hold-in',
    fill: () => {
      out.textContent = secret;
      if (!state.s) {
        state = { ...state, s: 1 };
        ctx.save(state);
      }
      return secret;
    },
    say: live.say,
    signal: abort.signal,
  });
  peek.classList.add('hold-peek');

  const card = div('role-card');
  card.append(pad, out);
  const box = div(`stack center role-screen ${type}-screen`);
  box.append(
    roleBadge(glyph),
    h3(`${type}-greeting`, greeting),
    ...[extra.top ?? []].flat(),
    card,
    peek,
    p('muted role-secret', STR.secret),
    ...[extra.bottom ?? []].flat(),
    live.el,
  );
  root.replaceChildren(box);
  return () => abort.abort();
}
