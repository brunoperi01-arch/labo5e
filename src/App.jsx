import React, { useState, useMemo, useEffect } from "react";
import MAT_CM2 from "./questions-cm2.json";
import MAT_5E from "./questions-5e.json";

// ── Niveaux disponibles ────────────────────────────────────────────────
const NIVEAUX = [
  { id: "cm2", nom: "CM2", sousTitre: "Primaire", emoji: "📘", couleur: "#00B894", matieres: MAT_CM2 },
  { id: "5eme", nom: "5ᵉ", sousTitre: "Collège", emoji: "📗", couleur: "#6C5CE7", matieres: MAT_5E },
];
const NIVEAU_KEY = "labo_niveau_choisi";

// ── Persistance locale (sur l'appareil, aucun serveur) ─────────────────
// Progression séparée par niveau pour ne pas mélanger CM2 et 5ᵉ
const RANG_NIVEAU = { Apprenti: 1, Bronze: 2, Argent: 3, Or: 4 };

function chargerProgression(niveauId) {
  try {
    const brut = localStorage.getItem(`labo_prog_${niveauId}`);
    if (!brut) return { pointsTotaux: 0, badges: {} };
    const data = JSON.parse(brut);
    return {
      pointsTotaux: data.pointsTotaux || 0,
      badges: data.badges || {},
    };
  } catch {
    return { pointsTotaux: 0, badges: {} };
  }
}

function sauverProgression(niveauId, progression) {
  try {
    localStorage.setItem(`labo_prog_${niveauId}`, JSON.stringify(progression));
  } catch {
    /* stockage indisponible : on continue sans planter */
  }
}

// ── Défi du jour ────────────────────────────────────────────────────────
const OBJECTIF_DEFI = 100; // points à gagner dans la matière du jour

// Clé de date locale AAAA-MM-JJ (change à minuit, heure de l'appareil)
function jourAujourdhui() {
  const d = new Date();
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const jour = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mois}-${jour}`;
}

// Transforme une chaîne (la date) en nombre stable, pour un tirage reproductible
function graine(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 1000000007;
  }
  return h;
}

// Matière tirée pour aujourd'hui : identique toute la journée, change chaque jour
function matiereDuJour(matieres) {
  const idx = graine(jourAujourdhui()) % matieres.length;
  return matieres[idx];
}

function chargerDefi(niveauId) {
  try {
    const brut = localStorage.getItem(`labo_defi_${niveauId}`);
    if (!brut) return { jour: null, points: 0, fait: false };
    const d = JSON.parse(brut);
    return { jour: d.jour || null, points: d.points || 0, fait: !!d.fait };
  } catch {
    return { jour: null, points: 0, fait: false };
  }
}

function sauverDefi(niveauId, defi) {
  try {
    localStorage.setItem(`labo_defi_${niveauId}`, JSON.stringify(defi));
  } catch {
    /* ignore */
  }
}

// Compare une saisie libre aux réponses acceptées (tolérant)
function normaliser(txt) {
  return String(txt)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // enlève les accents
    .replace(/[°²₂₃₄]/g, (m) => ({ "²": "2", "₂": "2", "₃": "3", "₄": "4" }[m] || ""))
    .replace(/\s+/g, " ") // espaces multiples → un seul (pour "300 000")
    .replace(/[.,](?=\d)/g, "") // séparateurs de milliers dans les nombres
    .trim();
}

function saisieCorrecte(saisie, reponses) {
  const s = normaliser(saisie).replace(/\s/g, "");
  return reponses.some((r) => normaliser(r).replace(/\s/g, "") === s);
}

// ── Composant principal ────────────────────────────────────────────────
export default function App() {
  // Niveau sélectionné (repris depuis localStorage si déjà choisi)
  const [niveau, setNiveau] = useState(() => {
    try {
      const id = localStorage.getItem(NIVEAU_KEY);
      return NIVEAUX.find((n) => n.id === id) || null;
    } catch {
      return null;
    }
  });
  const MATIERES = niveau ? niveau.matieres : [];

  const [matiere, setMatiere] = useState(null);
  const [chapitre, setChapitre] = useState(null);
  const [mode, setMode] = useState(null); // "revision" | "quiz"
  const [idx, setIdx] = useState(0);
  const [choisi, setChoisi] = useState(null);
  const [saisie, setSaisie] = useState("");
  const [valide, setValide] = useState(false);
  const [score, setScore] = useState(0);
  const [points, setPoints] = useState(0);
  const [streak, setStreak] = useState(0);
  const [dernierGain, setDernierGain] = useState(null); // {pts, bonus}
  const [fini, setFini] = useState(false);
  const [progression, setProgression] = useState(() =>
    chargerProgression(niveau ? niveau.id : "cm2")
  );
  const [enregistre, setEnregistre] = useState(false);
  const [defi, setDefi] = useState(() => chargerDefi(niveau ? niveau.id : "cm2"));

  // Choisir / changer de niveau : recharge la progression et le défi de ce niveau
  const choisirNiveau = (n) => {
    try {
      localStorage.setItem(NIVEAU_KEY, n.id);
    } catch {
      /* ignore */
    }
    setNiveau(n);
    setProgression(chargerProgression(n.id));
    setDefi(chargerDefi(n.id));
    setMatiere(null);
    setChapitre(null);
    setMode(null);
  };

  const changerNiveau = () => {
    setNiveau(null);
    setMatiere(null);
    setChapitre(null);
    setMode(null);
  };

  // Matière tirée pour aujourd'hui (stable sur la journée, selon le niveau)
  const matiereJour = useMemo(
    () => (niveau ? matiereDuJour(niveau.matieres) : null),
    [niveau]
  );
  const jour = jourAujourdhui();
  // Points du défi valables uniquement pour aujourd'hui
  const defiPoints = defi.jour === jour ? defi.points : 0;
  const defiFait = defi.jour === jour && defi.fait;

  const chap = chapitre;
  const question = chap && mode === "quiz" ? chap.questions[idx] : null;
  const total = chap ? chap.questions.length : 0;

  const ouvrirChapitre = (c) => {
    setChapitre(c);
    setMode(null);
    reinit();
  };

  const reinit = () => {
    setIdx(0);
    setChoisi(null);
    setSaisie("");
    setValide(false);
    setScore(0);
    setPoints(0);
    setStreak(0);
    setDernierGain(null);
    setFini(false);
    setEnregistre(false);
  };

  const lancerQuiz = () => {
    reinit();
    setMode("quiz");
  };

  const estSaisie = question && question.type === "saisie";
  const repondu = estSaisie ? saisie.trim() !== "" : choisi !== null;
  const estJuste = question
    ? estSaisie
      ? saisieCorrecte(saisie, question.reponses)
      : choisi === question.bonne
    : false;

  const valider = () => {
    if (!repondu) return;
    setValide(true);
    if (estJuste) {
      const nouvelleStreak = streak + 1;
      const bonus = Math.min((nouvelleStreak - 1) * 2, 10); // +2 par cran, max +10
      const gain = 10 + bonus;
      setScore((s) => s + 1);
      setStreak(nouvelleStreak);
      setPoints((p) => p + gain);
      setDernierGain({ pts: 10, bonus });
    } else {
      setStreak(0);
      setDernierGain(null);
    }
  };

  const suivant = () => {
    if (idx + 1 >= total) {
      setFini(true);
    } else {
      setIdx((i) => i + 1);
      setChoisi(null);
      setSaisie("");
      setValide(false);
    }
  };

  const ouvrirMatiere = (m) => {
    setMatiere(m);
    setChapitre(null);
    setMode(null);
  };

  const retourMatieres = () => {
    setMatiere(null);
    setChapitre(null);
    setMode(null);
  };

  const retourChapitres = () => {
    setChapitre(null);
    setMode(null);
  };

  const cleBadge = (m, c) => `${m.id}:${c.id}`;

  const recompense = useMemo(() => {
    const p = total ? score / total : 0;
    if (p === 1)
      return { rang: "Or", emoji: "🥇", badge: "🏆", txt: "Sans-faute, médaille d'or !", couleur: "#F39C12" };
    if (p >= 0.8)
      return { rang: "Argent", emoji: "🥈", badge: "⚡", txt: "Excellent, médaille d'argent !", couleur: "#95A5A6" };
    if (p >= 0.6)
      return { rang: "Bronze", emoji: "🥉", badge: "🔬", txt: "Bien joué, médaille de bronze !", couleur: "#CD7F32" };
    return { rang: "Apprenti", emoji: "📚", badge: "🧪", txt: "Continue, la récompense est proche !", couleur: "#6C5CE7" };
  }, [score, total]);

  // Enregistre points + meilleur badge quand le quiz se termine (une seule fois)
  useEffect(() => {
    if (!fini || !chap || !matiere || enregistre) return;
    const cle = cleBadge(matiere, chap);
    setProgression((prev) => {
      const ancien = prev.badges[cle];
      const ancienNiv = ancien ? RANG_NIVEAU[ancien.rang] || 0 : 0;
      const nouveauNiv = RANG_NIVEAU[recompense.rang] || 0;
      const badges = { ...prev.badges };
      // On ne garde que le meilleur rang obtenu sur ce chapitre
      if (nouveauNiv >= ancienNiv) {
        badges[cle] = {
          rang: recompense.rang,
          badge: recompense.badge,
          emoji: recompense.emoji,
        };
      }
      const maj = {
        pointsTotaux: prev.pointsTotaux + points,
        badges,
      };
      sauverProgression(niveau.id, maj);
      return maj;
    });

    // Défi du jour : cumuler les points si le quiz est dans la matière du jour
    if (matiereJour && matiere.id === matiereJour.id && points > 0) {
      setDefi((prev) => {
        const base = prev.jour === jour ? prev.points : 0;
        const dejaFait = prev.jour === jour && prev.fait;
        const nouveauxPoints = base + points;
        const maj = {
          jour,
          points: nouveauxPoints,
          fait: dejaFait || nouveauxPoints >= OBJECTIF_DEFI,
        };
        sauverDefi(niveau.id, maj);
        return maj;
      });
    }

    setEnregistre(true);
  }, [fini, chap, matiere, enregistre, points, recompense, matiereJour, jour, niveau]);

  const nbBadges = Object.keys(progression.badges).length;
  const nbBadgesOr = Object.values(progression.badges).filter(
    (b) => b.rang === "Or"
  ).length;

  // Nombre de chapitres réussis dans une matière donnée
  const badgesMatiere = (m) =>
    m.chapitres.filter((c) => progression.badges[cleBadge(m, c)]).length;

  const reinitProgression = () => {
    if (
      typeof window !== "undefined" &&
      window.confirm("Effacer tous les points et badges enregistrés ?")
    ) {
      const vide = { pointsTotaux: 0, badges: {} };
      setProgression(vide);
      sauverProgression(niveau.id, vide);
    }
  };

  return (
    <div style={S.page}>
      <style>{CSS}</style>
      <div style={S.wrap}>
        <header style={S.header}>
          <div style={S.logoRow}>
            <span style={S.logoMark}>
              {matiere ? matiere.icone : niveau ? niveau.emoji : "🎓"}
            </span>
            <div>
              <h1 style={S.h1}>Labo {niveau ? niveau.nom : ""}</h1>
              <p style={S.tagline}>
                {matiere
                  ? matiere.nom
                  : niveau
                  ? "Réviser & s'entraîner"
                  : "Choisis ta classe"}
              </p>
            </div>
            {niveau && !matiere && (
              <button onClick={changerNiveau} style={S.changeNiveau}>
                {niveau.nom} ⇄
              </button>
            )}
          </div>
        </header>

        {/* ÉCRAN 0 — CHOIX DU NIVEAU */}
        {!niveau && (
          <main>
            <p style={S.intro}>
              Choisis ta <strong>classe</strong> pour commencer. Chaque classe a
              ses matières, ses quiz et sa progression.
            </p>
            <div className="grid" style={S.grid}>
              {NIVEAUX.map((n) => (
                <button
                  key={n.id}
                  className="card"
                  style={S.card}
                  onClick={() => choisirNiveau(n)}
                >
                  <span style={{ ...S.cardBar, background: n.couleur }} />
                  <span style={S.matiereIcone}>{n.emoji}</span>
                  <span style={S.cardTitre}>{n.nom}</span>
                  <span style={S.cardSous}>{n.sousTitre}</span>
                  <span style={S.cardMeta}>
                    {n.matieres.length} matières →
                  </span>
                </button>
              ))}
            </div>
          </main>
        )}

        {/* ÉCRAN 1 — CHOIX DE LA MATIÈRE */}
        {niveau && !matiere && (
          <main>
            {/* Bandeau de progression globale */}
            <div style={S.progHero}>
              <div>
                <span style={S.progPts}>{progression.pointsTotaux}</span>
                <span style={S.progPtsLbl}> points au total</span>
              </div>
              {nbBadgesOr > 0 && (
                <span style={S.progOr}>
                  {nbBadgesOr} 🥇
                </span>
              )}
            </div>
            {nbBadges > 0 && (
              <p style={S.progSous}>
                {nbBadges} chapitre{nbBadges > 1 ? "s" : ""} réussi{nbBadges > 1 ? "s" : ""}
                {" · "}
                <button onClick={reinitProgression} style={S.resetLien}>
                  réinitialiser
                </button>
              </p>
            )}

            {/* Défi du jour */}
            <button
              onClick={() => ouvrirMatiere(matiereJour)}
              style={{
                ...S.defiCard,
                background: defiFait
                  ? "linear-gradient(135deg,#00B894,#009e80)"
                  : `linear-gradient(135deg,${matiereJour.couleur},#2D3436)`,
              }}
            >
              <div style={S.defiTop}>
                <span style={S.defiLabel}>🎯 Défi du jour</span>
                {defiFait && <span style={S.defiCheck}>✓ Réussi</span>}
              </div>
              <div style={S.defiTitre}>
                {matiereJour.icone} {matiereJour.nom}
              </div>
              <div style={S.defiSous}>
                {defiFait
                  ? `Bravo ! Reviens demain pour un nouveau défi.`
                  : `Gagne ${OBJECTIF_DEFI} points en ${matiereJour.nom} aujourd'hui`}
              </div>
              <div style={S.defiTrack}>
                <div
                  style={{
                    ...S.defiFill,
                    width: `${Math.min((defiPoints / OBJECTIF_DEFI) * 100, 100)}%`,
                  }}
                />
              </div>
              <div style={S.defiChiffre}>
                {Math.min(defiPoints, OBJECTIF_DEFI)} / {OBJECTIF_DEFI} pts
              </div>
            </button>

            <p style={S.intro}>
              Choisis une <strong>matière</strong>, puis un chapitre. Tu pourras
              réviser la fiche, puis lancer le quiz.
            </p>
            <div className="grid" style={S.grid}>
              {MATIERES.map((m) => {
                const reussis = badgesMatiere(m);
                return (
                  <button
                    key={m.id}
                    className="card"
                    style={S.card}
                    onClick={() => ouvrirMatiere(m)}
                  >
                    <span style={{ ...S.cardBar, background: m.couleur }} />
                    {m.id === matiereJour.id && (
                      <span style={S.cardDefi}>🎯</span>
                    )}
                    <span style={S.matiereIcone}>{m.icone}</span>
                    <span style={S.cardTitre}>{m.nom}</span>
                    <span style={S.cardMeta}>
                      {m.chapitres.length} chapitres · {reussis}/{m.chapitres.length} ✓
                    </span>
                  </button>
                );
              })}
            </div>
          </main>
        )}

        {/* ÉCRAN 2 — CHOIX DU CHAPITRE */}
        {matiere && !chap && (
          <main>
            <button onClick={retourMatieres} style={S.lien}>← Matières</button>
            <div style={{ ...S.chapHero, borderColor: matiere.couleur }}>
              <span style={{ ...S.badge, background: matiere.couleur }}>
                {matiere.icone} {matiere.nom}
              </span>
              <h2 style={S.chapTitre}>Choisis un chapitre</h2>
            </div>
            <div className="grid" style={S.grid}>
              {matiere.chapitres.map((c) => {
                const b = progression.badges[cleBadge(matiere, c)];
                return (
                  <button
                    key={c.id}
                    className="card"
                    style={S.card}
                    onClick={() => ouvrirChapitre(c)}
                  >
                    <span style={{ ...S.cardBar, background: c.couleur }} />
                    {b && <span style={S.cardMedaille}>{b.emoji}</span>}
                    <span style={S.cardTitre}>{c.titre}</span>
                    <span style={S.cardSous}>{c.sous}</span>
                    <span style={S.cardMeta}>
                      {c.fiche.length} pts de cours · {c.questions.length} questions →
                    </span>
                  </button>
                );
              })}
            </div>
          </main>
        )}

        {/* ÉCRAN CHOIX MODE */}
        {chap && !mode && (
          <main>
            <button onClick={retourChapitres} style={S.lien}>← Chapitres</button>
            <div style={{ ...S.chapHero, borderColor: chap.couleur }}>
              <span style={{ ...S.badge, background: chap.couleur }}>{chap.sous}</span>
              <h2 style={S.chapTitre}>{chap.titre}</h2>
            </div>
            <div className="grid" style={S.grid}>
              <button className="card" style={S.modeCard} onClick={() => setMode("revision")}>
                <span style={S.modeEmoji}>📖</span>
                <span style={S.modeTitre}>Réviser la fiche</span>
                <span style={S.modeSous}>L'essentiel à retenir avant de s'entraîner</span>
              </button>
              <button
                className="card"
                style={{ ...S.modeCard, background: chap.couleur, color: "#fff" }}
                onClick={lancerQuiz}
              >
                <span style={S.modeEmoji}>✏️</span>
                <span style={S.modeTitre}>Lancer le quiz</span>
                <span style={{ ...S.modeSous, color: "rgba(255,255,255,0.85)" }}>
                  {chap.questions.length} questions · correction immédiate
                </span>
              </button>
            </div>
          </main>
        )}

        {/* ÉCRAN RÉVISION */}
        {chap && mode === "revision" && (
          <main>
            <div style={S.quizTop}>
              <button onClick={() => setMode(null)} style={S.lien}>← Retour</button>
              <span style={{ ...S.badge, background: chap.couleur }}>Fiche de révision</span>
            </div>
            <h2 style={S.question}>{chap.titre}</h2>
            <ol style={S.ficheList}>
              {chap.fiche.map((point, i) => (
                <li key={i} style={S.fichePoint}>
                  <span style={{ ...S.ficheNum, background: chap.couleur }}>{i + 1}</span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
            <button style={{ ...S.action, background: chap.couleur }} onClick={lancerQuiz}>
              Je révise, je lance le quiz →
            </button>
          </main>
        )}

        {/* ÉCRAN QUIZ */}
        {chap && mode === "quiz" && !fini && (
          <main>
            <div style={S.quizTop}>
              <button onClick={() => setMode(null)} style={S.lien}>← Quitter</button>
              <span style={{ ...S.badge, background: chap.couleur }}>{chap.titre}</span>
            </div>

            <div style={S.progressTrack}>
              <div
                style={{
                  ...S.progressFill,
                  width: `${((idx + (valide ? 1 : 0)) / total) * 100}%`,
                  background: chap.couleur,
                }}
              />
            </div>
            <div style={S.statsRow}>
              <span style={S.compteur}>Question {idx + 1} / {total}</span>
              <div style={S.statsRight}>
                {streak >= 2 && (
                  <span style={S.streakTag}>🔥 série ×{streak}</span>
                )}
                <span style={{ ...S.pointsTag, background: chap.couleur }}>
                  {points} pts
                </span>
              </div>
            </div>

            <h2 style={S.question}>{question.q}</h2>

            {estSaisie ? (
              <div>
                <input
                  type="text"
                  value={saisie}
                  disabled={valide}
                  onChange={(e) => setSaisie(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && repondu && !valide) valider();
                  }}
                  placeholder={question.placeholder || "Ta réponse…"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  style={{
                    ...S.input,
                    borderColor: valide
                      ? estJuste
                        ? "#00B894"
                        : "#E74C3C"
                      : "#E4E7F2",
                  }}
                />
                <p style={S.inputHint}>✏️ Tape ta réponse (accents et majuscules ignorés)</p>
              </div>
            ) : (
              <div style={S.choix}>
                {question.choix.map((txt, i) => {
                  let cls = "rep";
                  if (valide) {
                    if (i === question.bonne) cls += " bonne";
                    else if (i === choisi) cls += " mauvaise";
                    else cls += " neutre";
                  } else if (i === choisi) {
                    cls += " active";
                  }
                  return (
                    <button
                      key={i}
                      className={cls}
                      style={S.rep}
                      disabled={valide}
                      onClick={() => setChoisi(i)}
                    >
                      <span style={S.repLettre}>{String.fromCharCode(65 + i)}</span>
                      {txt}
                    </button>
                  );
                })}
              </div>
            )}

            {valide && (
              <div
                style={{
                  ...S.expli,
                  borderColor: estJuste ? "#00B894" : "#E74C3C",
                }}
              >
                <div style={S.expliHead}>
                  <strong>{estJuste ? "✓ Correct. " : "✗ Faux. "}</strong>
                  {estJuste && dernierGain && (
                    <span style={S.gainTag}>
                      +{dernierGain.pts + dernierGain.bonus} pts
                      {dernierGain.bonus > 0 && (
                        <span style={S.gainBonus}> (dont +{dernierGain.bonus} série 🔥)</span>
                      )}
                    </span>
                  )}
                </div>
                {!estJuste && estSaisie && (
                  <div style={S.bonneRep}>
                    Réponse attendue : <strong>{question.reponses[0]}</strong>
                  </div>
                )}
                {question.explication}
              </div>
            )}

            {!valide ? (
              <button
                style={{ ...S.action, opacity: repondu ? 1 : 0.4 }}
                disabled={!repondu}
                onClick={valider}
              >
                Valider
              </button>
            ) : (
              <button style={S.action} onClick={suivant}>
                {idx + 1 >= total ? "Voir mon résultat" : "Question suivante →"}
              </button>
            )}
          </main>
        )}

        {/* ÉCRAN RÉSULTAT */}
        {chap && mode === "quiz" && fini && (
          <main style={S.resultat}>
            <div
              className="reward"
              style={{ ...S.medaille, borderColor: recompense.couleur }}
            >
              <span style={S.medailleEmoji}>{recompense.emoji}</span>
            </div>
            <span style={{ ...S.rang, color: recompense.couleur }}>
              Médaille {recompense.rang}
            </span>
            <p style={S.resTxt}>{recompense.txt}</p>

            <div style={S.scoreCards}>
              <div style={S.scoreCard}>
                <span style={S.scoreCardVal}>{points}</span>
                <span style={S.scoreCardLbl}>points</span>
              </div>
              <div style={S.scoreCard}>
                <span style={S.scoreCardVal}>{score}/{total}</span>
                <span style={S.scoreCardLbl}>bonnes réponses</span>
              </div>
            </div>

            <div style={{ ...S.badgeGagne, background: recompense.couleur }}>
              <span style={S.badgeGagneEmoji}>{recompense.badge}</span>
              <span>Badge débloqué : {chap.titre}</span>
            </div>

            <div style={S.resBtns}>
              <button style={S.action} onClick={lancerQuiz}>Rejouer pour plus de points</button>
              <button style={S.actionSec} onClick={() => setMode("revision")}>
                Revoir la fiche
              </button>
              <button style={S.actionSec} onClick={retourChapitres}>
                Autre chapitre
              </button>
              <button style={S.actionSec} onClick={retourMatieres}>
                Autre matière
              </button>
            </div>
          </main>
        )}

        <footer style={S.footer}>Conforme au programme de 5ᵉ · cycle 4</footer>
      </div>
    </div>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────
const S = {
  page: {
    minHeight: "100vh",
    background: "#F4F5FB",
    fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
    color: "#2D3436",
    padding: "16px",
  },
  wrap: { maxWidth: 680, margin: "0 auto" },
  header: { padding: "12px 0 24px" },
  logoRow: { display: "flex", alignItems: "center", gap: 14 },
  changeNiveau: {
    marginLeft: "auto",
    background: "#fff",
    border: "2px solid #E4E7F2",
    borderRadius: 20,
    padding: "6px 14px",
    fontSize: 13,
    fontWeight: 800,
    color: "#2D3436",
    cursor: "pointer",
  },
  logoMark: {
    fontSize: 34,
    width: 56,
    height: 56,
    display: "grid",
    placeItems: "center",
    background: "linear-gradient(135deg,#6C5CE7,#00B894)",
    color: "#fff",
    borderRadius: 16,
  },
  h1: { margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: "-0.5px" },
  tagline: { margin: 0, fontSize: 13, color: "#636E72" },
  progHero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#fff",
    borderRadius: 18,
    padding: "16px 18px",
    boxShadow: "0 2px 10px rgba(45,52,54,0.06)",
    marginBottom: 10,
  },
  progPts: { fontSize: 26, fontWeight: 800, color: "#6C5CE7" },
  progPtsLbl: { fontSize: 14, color: "#636E72", fontWeight: 600 },
  progBadges: { display: "flex", gap: 6 },
  progBadge: { fontSize: 24 },
  progOr: { fontSize: 20, fontWeight: 800, color: "#F39C12" },
  matiereIcone: { fontSize: 34, marginTop: 4 },
  defiCard: {
    display: "block",
    width: "100%",
    textAlign: "left",
    border: "none",
    borderRadius: 18,
    padding: "18px 20px",
    color: "#fff",
    cursor: "pointer",
    margin: "0 0 22px",
    boxShadow: "0 4px 16px rgba(45,52,54,0.15)",
  },
  defiTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  defiLabel: {
    fontSize: 13,
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    opacity: 0.9,
  },
  defiCheck: {
    fontSize: 13,
    fontWeight: 800,
    background: "rgba(255,255,255,0.25)",
    padding: "3px 10px",
    borderRadius: 20,
  },
  defiTitre: { fontSize: 22, fontWeight: 800, margin: "8px 0 2px" },
  defiSous: { fontSize: 14, opacity: 0.92, lineHeight: 1.4 },
  defiTrack: {
    height: 10,
    background: "rgba(255,255,255,0.25)",
    borderRadius: 10,
    overflow: "hidden",
    margin: "14px 0 6px",
  },
  defiFill: {
    height: "100%",
    background: "#fff",
    borderRadius: 10,
    transition: "width .4s ease",
  },
  defiChiffre: { fontSize: 13, fontWeight: 700, textAlign: "right", opacity: 0.95 },
  cardDefi: {
    position: "absolute",
    top: 12,
    right: 12,
    fontSize: 20,
  },
  progSous: { fontSize: 13, color: "#636E72", margin: "0 0 18px", fontWeight: 600 },
  resetLien: {
    background: "none",
    border: "none",
    color: "#B2BEC3",
    fontSize: 13,
    cursor: "pointer",
    textDecoration: "underline",
    padding: 0,
    fontWeight: 600,
  },
  cardMedaille: {
    position: "absolute",
    top: 12,
    right: 12,
    fontSize: 22,
  },
  intro: { fontSize: 16, lineHeight: 1.5, color: "#636E72", margin: "0 0 22px" },
  grid: { display: "grid", gap: 14, gridTemplateColumns: "1fr 1fr" },
  card: {
    position: "relative",
    textAlign: "left",
    background: "#fff",
    border: "none",
    borderRadius: 18,
    padding: "20px 18px 18px",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    boxShadow: "0 2px 10px rgba(45,52,54,0.06)",
    overflow: "hidden",
  },
  cardBar: { position: "absolute", top: 0, left: 0, right: 0, height: 5 },
  cardTitre: { fontSize: 16, fontWeight: 700, marginTop: 6 },
  cardSous: { fontSize: 13, color: "#636E72" },
  cardMeta: { fontSize: 12, color: "#B2BEC3", marginTop: 10, fontWeight: 600 },
  chapHero: {
    background: "#fff",
    borderLeft: "5px solid",
    borderRadius: 14,
    padding: "18px 20px",
    margin: "14px 0 22px",
    boxShadow: "0 2px 10px rgba(45,52,54,0.06)",
  },
  chapTitre: { margin: "10px 0 0", fontSize: 23, fontWeight: 800 },
  modeCard: {
    alignItems: "flex-start",
    padding: "22px 18px",
    minHeight: 150,
    justifyContent: "flex-start",
  },
  modeEmoji: { fontSize: 30 },
  modeTitre: { fontSize: 17, fontWeight: 800, marginTop: 10 },
  modeSous: { fontSize: 13, color: "#636E72", marginTop: 4, lineHeight: 1.4 },
  quizTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  lien: {
    background: "none",
    border: "none",
    color: "#636E72",
    fontSize: 14,
    cursor: "pointer",
    fontWeight: 600,
    padding: 0,
  },
  badge: {
    color: "#fff",
    fontSize: 12,
    fontWeight: 700,
    padding: "5px 12px",
    borderRadius: 20,
    display: "inline-block",
  },
  ficheList: { listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 12 },
  fichePoint: {
    display: "flex",
    gap: 14,
    background: "#fff",
    borderRadius: 14,
    padding: "16px 16px",
    fontSize: 15,
    lineHeight: 1.5,
    boxShadow: "0 2px 10px rgba(45,52,54,0.06)",
    alignItems: "flex-start",
  },
  ficheNum: {
    flexShrink: 0,
    width: 26,
    height: 26,
    borderRadius: 8,
    color: "#fff",
    display: "grid",
    placeItems: "center",
    fontWeight: 800,
    fontSize: 14,
  },
  progressTrack: { height: 8, background: "#E4E7F2", borderRadius: 10, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 10, transition: "width .3s ease" },
  compteur: { fontSize: 13, color: "#636E72", margin: "10px 0 4px", fontWeight: 600 },
  question: { fontSize: 21, fontWeight: 700, lineHeight: 1.35, margin: "8px 0 20px" },
  choix: { display: "flex", flexDirection: "column", gap: 11 },
  input: {
    width: "100%",
    border: "2px solid #E4E7F2",
    borderRadius: 14,
    padding: "16px 18px",
    fontSize: 18,
    fontWeight: 600,
    color: "#2D3436",
    background: "#fff",
    outline: "none",
    transition: "border-color .15s ease",
  },
  inputHint: { fontSize: 13, color: "#B2BEC3", margin: "8px 2px 0", fontWeight: 600 },
  bonneRep: {
    fontSize: 14,
    color: "#636E72",
    margin: "0 0 6px",
  },
  rep: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    textAlign: "left",
    background: "#fff",
    border: "2px solid #E4E7F2",
    borderRadius: 14,
    padding: "14px 16px",
    fontSize: 15.5,
    cursor: "pointer",
    transition: "all .15s ease",
    color: "#2D3436",
  },
  repLettre: {
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: 8,
    background: "#F4F5FB",
    display: "grid",
    placeItems: "center",
    fontWeight: 800,
    fontSize: 14,
  },
  expli: {
    marginTop: 18,
    background: "#fff",
    border: "2px solid",
    borderRadius: 14,
    padding: "14px 16px",
    fontSize: 14.5,
    lineHeight: 1.5,
  },
  action: {
    marginTop: 20,
    width: "100%",
    background: "#2D3436",
    color: "#fff",
    border: "none",
    borderRadius: 14,
    padding: "16px",
    fontSize: 16,
    fontWeight: 700,
    cursor: "pointer",
  },
  actionSec: {
    marginTop: 12,
    width: "100%",
    background: "#fff",
    color: "#2D3436",
    border: "2px solid #E4E7F2",
    borderRadius: 14,
    padding: "14px",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
  },
  statsRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    margin: "10px 0 4px",
  },
  statsRight: { display: "flex", alignItems: "center", gap: 8 },
  streakTag: {
    fontSize: 12,
    fontWeight: 700,
    color: "#E67E22",
    background: "#FEF5E7",
    padding: "4px 9px",
    borderRadius: 20,
  },
  pointsTag: {
    color: "#fff",
    fontSize: 13,
    fontWeight: 800,
    padding: "4px 12px",
    borderRadius: 20,
  },
  expliHead: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 4,
  },
  gainTag: { fontSize: 13, fontWeight: 800, color: "#00B894" },
  gainBonus: { fontWeight: 600, color: "#E67E22" },
  medaille: {
    width: 110,
    height: 110,
    margin: "0 auto",
    borderRadius: "50%",
    border: "4px solid",
    background: "#fff",
    display: "grid",
    placeItems: "center",
    boxShadow: "0 6px 24px rgba(45,52,54,0.12)",
  },
  medailleEmoji: { fontSize: 56 },
  rang: { display: "block", fontSize: 22, fontWeight: 800, marginTop: 16 },
  scoreCards: { display: "flex", gap: 12, justifyContent: "center", margin: "22px 0 0" },
  scoreCard: {
    background: "#fff",
    borderRadius: 16,
    padding: "16px 22px",
    minWidth: 110,
    boxShadow: "0 2px 10px rgba(45,52,54,0.06)",
  },
  scoreCardVal: { display: "block", fontSize: 28, fontWeight: 800 },
  scoreCardLbl: { fontSize: 12, color: "#636E72", fontWeight: 600 },
  badgeGagne: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    color: "#fff",
    fontWeight: 700,
    fontSize: 15,
    borderRadius: 14,
    padding: "14px 18px",
    margin: "22px 0 0",
  },
  badgeGagneEmoji: { fontSize: 22 },
  resultat: { textAlign: "center", padding: "30px 0" },
  resEmoji: { fontSize: 64, display: "block" },
  resScore: { fontSize: 44, fontWeight: 800, margin: "14px 0 4px" },
  resTxt: { fontSize: 17, color: "#636E72", margin: 0 },
  resBtns: { marginTop: 26 },
  footer: { textAlign: "center", fontSize: 12, color: "#B2BEC3", padding: "30px 0 14px" },
};

const CSS = `
  .card:hover { transform: translateY(-3px); box-shadow: 0 8px 20px rgba(45,52,54,0.10); }
  .rep.active { border-color: #6C5CE7 !important; background: #F3F1FE !important; }
  .rep.bonne { border-color: #00B894 !important; background: #E6F9F3 !important; }
  .rep.mauvaise { border-color: #E74C3C !important; background: #FDEEEC !important; }
  .rep.neutre { opacity: 0.55; }
  .rep:not(:disabled):hover { border-color: #B9B0F0; }
  .reward { animation: pop .5s cubic-bezier(.18,.89,.32,1.28); }
  @keyframes pop {
    0% { transform: scale(0) rotate(-20deg); opacity: 0; }
    100% { transform: scale(1) rotate(0); opacity: 1; }
  }
  @media (max-width: 520px) {
    .grid { grid-template-columns: 1fr !important; }
    .card { padding: 16px 14px 14px; }
  }
`;
