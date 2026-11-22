const scriptLoads = new Map();

export function loadExternalScript(url) {
  if (!scriptLoads.has(url)) {
    const load = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error(`Falha ao carregar ${url}`));
      };
      document.head.append(script);
    });
    scriptLoads.set(url, load.catch(error => {
      scriptLoads.delete(url);
      throw error;
    }));
  }
  return scriptLoads.get(url);
}
