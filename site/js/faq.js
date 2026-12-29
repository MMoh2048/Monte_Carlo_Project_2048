/** Onglet FAQ : des questions rangées par sujet, une seule réponse ouverte à la fois. */

import { TOPICS } from "./faq-content.js";

const CHEVRON = `
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>`;

/** `params` vient de l'adresse : [sujet], facultatif. */
export function showFaq(container, [asked]) {
  const topic = TOPICS.find(({ key }) => key === asked) ?? TOPICS[0];
  const links = TOPICS.map(({ key, name, questions }) => `
    <a href="#faq/${key}"${key === topic.key ? ' aria-current="page"' : ""}><span>${name}</span><span>${questions.length}</span></a>`);
  // L'attribut `name` commun fait que le navigateur referme les autres réponses.
  const questions = topic.questions.map(([question, answer], i) => `
    <details name="faq"${i === 0 ? " open" : ""}>
      <summary><h2>${question}</h2>${CHEVRON}</summary>
      ${answer.map((paragraph) => `<p>${paragraph}</p>`).join("")}
    </details>`);
  container.innerHTML = `
    <div class="faq">
      <section class="panel">
        <h1>Questions fréquentes</h1>
        <p>Tout ce qu'il faut savoir pour comprendre le jeu, les agents et le site.</p>
        <nav aria-label="Choisir un sujet">${links.join("")}</nav>
      </section>
      <div class="questions">${questions.join("")}</div>
    </div>`;
  return () => {};
}
