import { hostToolList } from '../components/party-bar.js';
import { card } from '../components/parts.js';
import { removePrintPack } from '../components/print-pack.js';
import { classes, div } from '../core/dom.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Host Tools',
};

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session, onCleanup) => {
    const menu = div(classes('stack', 'page'));
    menu.append(...hostToolList(session).map(card));
    onCleanup(removePrintPack);
    return [hostHeader(session, STR.title), menu];
  });
}
