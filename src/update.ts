export function setupUpdate(button: HTMLButtonElement) {
  let request: AbortController | undefined;
  button.onclick = async () => {
    if (request) return;
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    button.disabled = true;
    button.textContent = "CHECKING…";
    const url = new URL(location.href);
    url.searchParams.set("update", String(Date.now()));
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
        redirect: "error",
      });
      if (!response.ok) throw new Error("Update check failed");
      const page = new DOMParser().parseFromString(
        await response.text(),
        "text/html",
      );
      const release = page.documentElement.dataset.release;
      if (!release || !page.querySelector("#update"))
        throw new Error("Invalid release");
      if (request !== controller) return;
      if (release === document.documentElement.dataset.release) {
        button.textContent = "UP TO DATE";
      } else {
        button.textContent = "UPDATING…";
        location.replace(url.href);
      }
    } catch {
      if (request === controller) button.textContent = "RETRY UPDATE";
    } finally {
      clearTimeout(timeout);
      if (request === controller) {
        button.disabled = false;
        request = undefined;
      }
    }
  };
  return () => {
    request?.abort();
    request = undefined;
    button.disabled = false;
    button.textContent = "UPDATE GAME";
  };
}
