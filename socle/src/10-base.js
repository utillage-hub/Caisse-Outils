  /* Base : petits outils du socle. Rien ici ne dépend d'une application. Chrome 78 (Android 7). */
  const Socle = { VERSION: '@VERSION@' };
  const styles = [];
  function poserStyles() {
    if (document.getElementById('socle-style')) return;
    const s = document.createElement('style'); s.id = 'socle-style'; s.textContent = styles.join('\n');
    (document.head || document.documentElement).appendChild(s);
  }
