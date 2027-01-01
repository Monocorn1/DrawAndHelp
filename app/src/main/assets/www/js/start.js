// Starts the app. Loaded last.

const start = async was => {
  reopen = was?.edit || null;
  typing = was?.form || null;
  itemBack = was?.npc || null;
  addEventListener('hashchange', () => show(true));
  show(false);
  try {
    const [d, user] = await Promise.all([window.noterHost.use('db'), window.noterHost.use('user')]);
    const id = d && await user?.id();
    if (id) { root = `data/users/${id}/lists`; db = d; } else offline = true;
  } catch { offline = true; }
  if (db) watchPlayers(); else drawPlayers();
};
start();
