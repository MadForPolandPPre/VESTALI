/** The explanation shown wherever we ask for health information. */
export function HealthIntro() {
  return (
    <ul className="list-disc space-y-2 pl-6">
      <li>Te lo chiediamo per adattare a te i consigli di prevenzione e le storie che ti proponiamo.</li>
      <li>
        Solo tu puoi vedere queste informazioni: non le mostriamo mai agli altri iscritti e non servono a fare
        diagnosi.
      </li>
      <li>Puoi modificarle o cancellarle quando vuoi dal tuo profilo.</li>
    </ul>
  );
}
