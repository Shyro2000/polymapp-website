const labels = {
  de: ["Tarif wählen", "Plätze", "CHF 0/Jahr", "später ca.", "/Jahr", "Tarife werden geladen …", "Erneut laden", "Die Tarife haben sich geändert. Bitte prüfen Sie Ihre Auswahl.", "Aktuell kostenlos. Es wird kein kostenpflichtiges Abo abgeschlossen.", "Sie bestätigen ein kostenpflichtiges Jahresabo."],
  en: ["Choose a plan", "seats", "CHF 0/year", "later approx.", "/year", "Loading plans …", "Retry", "Plans have changed. Please review your selection.", "Currently free. No paid subscription will be started.", "You are confirming a paid annual subscription."],
  fr: ["Choisir un tarif", "places", "CHF 0/an", "plus tard env.", "/an", "Chargement des tarifs…", "Réessayer", "Les tarifs ont changé. Veuillez vérifier votre choix.", "Gratuit actuellement. Aucun abonnement payant ne sera souscrit.", "Vous confirmez un abonnement annuel payant."]
};

export function creationPrices(lang, fetchCatalog, uid) {
  const t = labels[lang];
  const slot = document.getElementById("createTariffSlot");
  const submit = document.getElementById("createCompanyButton");
  let generation = 0, owner, data, menu;
  const describe = plan => {
    const amount = new Intl.NumberFormat(lang + "-CH", {maximumFractionDigits:2}).format(plan.annualCents / 100);
    const annual = "CHF " + amount + t[4];
    return plan.seatLimit + " " + t[1] + " · " +
      (plan.paidEnrollmentEnabled ? annual : t[2] + " (" + t[3] + " " + annual + ")");
  };
  async function catalog() {
    const {data:v} = await fetchCatalog();
    if (typeof v?.paidEnrollmentEnabled !== "boolean" || !v.pricingVersion ||
        !Array.isArray(v.tariffs) || !v.tariffs.length || !v.tariffs.every(p =>
          Number.isInteger(p.seatLimit) && p.seatLimit > 0 && Number.isSafeInteger(p.annualCents) &&
          p.annualCents >= 0 && Number.isFinite(p.monthlyRate))) throw Error(t[7]);
    return v;
  }
  function render(v, previous) {
    data = v;
    const label = document.createElement("label");
    label.textContent = t[0]; label.htmlFor = "creationSeatPlan";
    menu = document.createElement("select"); menu.id = label.htmlFor; menu.required = true;
    menu.add(new Option(t[0], ""));
    for (const p of v.tariffs) menu.add(new Option(describe({...p, paidEnrollmentEnabled:v.paidEnrollmentEnabled}), String(p.seatLimit)));
    menu.value = previous || "";
    const toggle = () => { submit.disabled = !menu.value; };
    menu.onchange = toggle; toggle();
    slot.replaceChildren(label, menu);
  }
  function reset() { generation++; owner = data = menu = null; slot.replaceChildren(); submit.disabled = true; }
  async function setup() {
    const account = uid();
    if (!account || owner === account) return;
    reset(); owner = account;
    const stamp = generation;
    slot.textContent = t[5];
    try {
      const v = await catalog();
      if (stamp === generation && uid() === account) render(v);
    } catch {
      if (stamp !== generation || uid() !== account) return;
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = t[6];
      retry.onclick = () => { reset(); setup(); }; slot.replaceChildren(retry);
    }
  }
  async function selected() {
    const stamp = generation, selection = menu?.value;
    if (!selection || !owner || owner !== uid()) throw Error(t[0]);
    const v = await catalog();
    if (stamp !== generation || owner !== uid() || menu.value !== selection) throw Error(t[7]);
    const plan = v.tariffs.find(p => String(p.seatLimit) === selection);
    const old = data.tariffs.find(p => String(p.seatLimit) === selection);
    if (!old || !plan || old.annualCents !== plan.annualCents || old.monthlyRate !== plan.monthlyRate ||
        v.pricingVersion !== data.pricingVersion || v.paidEnrollmentEnabled !== data.paidEnrollmentEnabled) {
      render(v, selection); throw Error(t[7]);
    }
    return {...plan, pricingVersion:v.pricingVersion, paidEnrollmentEnabled:v.paidEnrollmentEnabled,
      notice:t[v.paidEnrollmentEnabled ? 9 : 8]};
  }
  return {setup, selected, reset, describe};
}
