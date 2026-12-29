// The Email link opens a mail app, but not every visitor has one set up. So a
// click also copies the address, and the link says so for a moment.

const SHOWN = 2500; // milliseconds

const link = document.querySelector("#email");
const label = link.textContent;
let timer;

link.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(link.href.replace("mailto:", ""));
  } catch {
    return; // copying can be blocked, and then there is nothing to announce
  }
  link.textContent = "Copied!";
  link.classList.add("copied");
  clearTimeout(timer);
  timer = setTimeout(() => {
    link.textContent = label;
    link.classList.remove("copied");
  }, SHOWN);
});
