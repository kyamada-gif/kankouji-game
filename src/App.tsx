import { useEffect, useMemo, useState } from "react";
import type { Hotspot, Mode, StageId } from "./types";
import { HAZARDS } from "./data/hazards";
import { ACTORS } from "./data/actors";
import { TRUCKS } from "./data/trucks";
import { STAGES } from "./data/stages";
import { Scene } from "./components/Scene";
import { HazardPanel } from "./components/HazardPanel";
import { HotspotEditor } from "./components/HotspotEditor";
import { RolePanel } from "./components/RolePanel";
import type { MeTab } from "./components/RolePanel";
import { Timeline } from "./components/Timeline";
import { TruckPanel } from "./components/TruckPanel";
import { IndustryView } from "./industry/IndustryView";
import type { IndState } from "./industry/indState";
import { IND_DEFAULT } from "./industry/indState";
import { Home } from "./learn/Home";
import { Intro } from "./learn/Intro";
import type { OverviewEntry } from "./learn/OverviewActions";
import { overviewNext, overviewSteps } from "./learn/OverviewActions";
import { loadIntroSeen, saveIntroSeen } from "./learn/intros";
import { accessFor } from "./learn/unlock";
import { SideCoach, SideFree } from "./learn/Coach";
import { SiteCard } from "./learn/SiteCard";
import { SITE_TASKS } from "./learn/siteTasks";
import type { SceneMode } from "./sceneLesson/SceneLessonView";
import { SceneLessonView } from "./sceneLesson/SceneLessonView";
import * as STAGES_SCENE from "./sceneLesson/stagesScene";
import { RoleQuiz } from "./components/RoleQuiz";
import type { QuizResult } from "./learn/quiz";
import { quizKey, quizRoles } from "./learn/quiz";
import { CHAPTERS, tourLabel, tourOf } from "./learn/chapters";
import type { Apply } from "./learn/chapters";
import { OverviewView } from "./overview/OverviewView";
import type { OvState } from "./overview/engine";
import {
  goGuide,
  goMission,
  goPractice,
  goTest,
  initState,
  isPassed,
} from "./overview/engine";
import { loadProgress, saveProgress } from "./overview/progress";
import { COURSES } from "./overview/courses";
import { FINAL } from "./overview/finalContent";

const OVERRIDE_KEY = "kankouji:hotspots";

function loadOverrides(): Record<string, Hotspot> {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveOverrides(o: Record<string, Hotspot>) {
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o));
  } catch {
    /* 保存できなくても動作は続ける */
  }
}

const DONE_KEY = "kankouji:done";

function loadDone(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

function saveDone(d: Set<string>) {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([...d]));
  } catch {
    /* 保存できなくても動作は続ける */
  }
}

type Screen = "home" | "intro" | "overview" | "site" | "industry" | "scene";

const OV_NAMES = {
  guide: "使い方ガイド",
  free: "自由に触る",
  practice: "演習",
  test: "確認テスト",
  result: "確認テストの結果",
};

// 開発用：URL に ?edit を付けると、危険探しの位置編集を出す
const EDIT_ALLOWED =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("edit");

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [ind, setInd] = useState<IndState>(IND_DEFAULT);
  const [tour, setTour] = useState<{ chapter: number; step: number } | null>(
    null,
  );
  /** 今いる章（ガイドなしで見ているときも保持） */
  const [current, setCurrent] = useState<number | null>(null);
  const [done, setDone] = useState(loadDone);
  const [focus, setFocus] = useState<{
    cx: number;
    cy: number;
    w: number;
  } | null>(null);
  const [focusKey, setFocusKey] = useState("");
  const [mode, setMode] = useState<Mode>("A");
  const [stageId, setStageId] = useState<StageId>(1);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [hazardId, setHazardId] = useState<string | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [truckId, setTruckId] = useState<string | null>(null);
  const [meTab, setMeTab] = useState<MeTab>("overview");
  const [reveal, setReveal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [overrides, setOverrides] = useState(loadOverrides);
  // A の問題モード（'free' は問題の途中で名札を出して見ている状態）
  const [quiz, setQuiz] = useState<"off" | "on" | "free">("off");
  const [quizSolved, setQuizSolved] = useState<Set<string>>(new Set());
  const [quizResult, setQuizResult] = useState<QuizResult>(null);
  const [quizHints, setQuizHints] = useState(0);
  const [quizSkip, setQuizSkip] = useState(0);

  // 演習と確認テストがある章と、最後の総合テスト。進み具合は章ごとに保存する
  const [ovs, setOvs] = useState(() =>
    [...COURSES, FINAL].map((c) => initState(loadProgress(c.storageKey), c)),
  );
  useEffect(() => {
    ovs.forEach((s) => saveProgress(s.course.storageKey, s.progress));
  }, [ovs]);
  /** 章の番号の状態を変える */
  const actOn = (chapter: number) => (f: (s: OvState) => OvState) =>
    setOvs((all) => all.map((s, i) => (i === chapter ? f(s) : s)));
  /** 今マップで開いている章 */
  const [ovAt, setOvAt] = useState(0);
  const cur = ovs[ovAt];
  const setCur = actOn(ovAt);

  // 現場の絵で学ぶ章（今は3章だけ）。ガイド・演習・確認テストを断面図の上で進める
  const SCENE_CHAPTERS: Record<number, typeof STAGES_SCENE> = { 2: STAGES_SCENE };
  const [scene, setScene] = useState<{
    chapter: number;
    mode: SceneMode;
    mi?: number;
    key: string;
  } | null>(null);
  const [sceneWhere, setSceneWhere] = useState<{
    mode: SceneMode;
    count?: string;
  }>({ mode: "guide" });
  const openScene = (chapter: number, mode: SceneMode, mi?: number) => {
    setTour(null);
    setCurrent(null);
    setSite(null);
    setScene({ chapter, mode, mi, key: `${chapter}-${mode}-${Date.now()}` });
    setSceneWhere({ mode });
    setScreen("scene");
  };

  const openOverview = (chapter: number, go: (s: OvState) => OvState) => {
    if (SCENE_CHAPTERS[chapter]) {
      const probe = go(ovs[chapter]);
      return openScene(
        chapter,
        probe.mode === "test" ? "test" : probe.mode === "guide" ? "guide" : "practice",
        probe.mode === "practice" ? probe.mi : undefined,
      );
    }
    setTour(null);
    setCurrent(null);
    setSite(null);
    actOn(chapter)(go);
    setOvAt(chapter);
    setScreen("overview");
  };

  // 章の導入記事。はじめて章に入るときだけ、本編の前に出す
  const [intro, setIntro] = useState(0);
  const [introSeen, setIntroSeen] = useState(loadIntroSeen);
  const openIntro = (chapter: number) => {
    setTour(null);
    setCurrent(null);
    setSite(null);
    setIntro(chapter);
    setScreen("intro");
  };
  /** 章のガイドを始める。演習がある章はマップのガイド、ほかの章は画面のガイド */
  const runGuide = (chapter: number) =>
    chapter < ovs.length
      ? openOverview(chapter, (s) => goGuide(s, 0))
      : goStep(chapter, 0);
  /** ガイドを、はじめにを読んでいなければ、はじめにから */
  const guideFrom = (chapter: number) =>
    introSeen.has(CHAPTERS[chapter].id)
      ? runGuide(chapter)
      : openIntro(chapter);

  const entries: (OverviewEntry | undefined)[] = ovs.slice(0, COURSES.length).map((s, i) => ({
    course: s.course,
    progress: s.progress,
    // 前の版の、画面のガイドを見た人も、見たことにする
    guideDone: s.progress.seen || (i > 0 && done.has(s.course.id)),
    guideLabel: i === 0 ? "使い方ガイド" : "ガイド",
    guideNote: `${s.course.guide.length - 1}ステップ`,
    guideText: s.course.guideText,
    guideButton: "ガイドを始める",
    onGuide: () => guideFrom(i),
    onSite:
      SITE_TASKS[s.course.id] && !SCENE_CHAPTERS[i]
        ? () => openSite(i)
        : undefined,
    onPractice: () => openOverview(i, goPractice),
    onTest: () => openOverview(i, goTest),
  }));

  /** はじめにを読んだら、その章の「次にやること」へ */
  const beginChapter = (chapter: number) => {
    const next = new Set(introSeen).add(CHAPTERS[chapter].id);
    setIntroSeen(next);
    saveIntroSeen(next);
    const entry = entries[chapter];
    if (!entry) return goStep(chapter, 0);
    const now = overviewSteps(entry).find((x) => x.state === "now")?.key;
    if (now === "site") openSite(chapter);
    else if (now === "practice") openOverview(chapter, goPractice);
    else if (now === "test") openOverview(chapter, goTest);
    else runGuide(chapter);
  };
  const startChapter = (chapter: number) => {
    if (introSeen.has(CHAPTERS[chapter].id)) beginChapter(chapter);
    else openIntro(chapter);
  };

  // 演習と確認テストがある章は、ガイドを見た後ではなく確認テストに合格したら終わり
  const finished = new Set(done);
  ovs.slice(0, COURSES.length).forEach((s) => {
    finished.delete(s.course.id);
    if (isPassed(s.progress, s.course)) finished.add(s.course.id);
  });
  /** 総合テスト：全部の章をクリアしたら受けられる */
  const finalAt = COURSES.length;
  const finalOpen = COURSES.every((c) => finished.has(c.id));
  const finalState = ovs[finalAt];

  const stage = STAGES[stageId - 1];
  const actors = useMemo(
    () => ACTORS.filter((a) => a.stage === stageId),
    [stageId],
  );
  const trucks = useMemo(
    () => TRUCKS.filter((t) => t.stage === stageId),
    [stageId],
  );
  const selectedTruck = trucks.find((t) => t.id === truckId) ?? null;
  const hazards = useMemo(
    () =>
      HAZARDS.filter((h) => h.stage === stageId).map((h) => ({
        ...h,
        ...overrides[h.id],
      })),
    [stageId, overrides],
  );
  const selectedHazard = hazards.find((h) => h.id === hazardId) ?? null;
  const selectedActor = actors.find((a) => a.id === actorId) ?? null;
  const flow =
    mode === "A" &&
    selectedActor?.role === "me" &&
    (meTab === "hvac" || meTab === "plumbing" || meTab === "fire")
      ? meTab
      : null;

  const quizUnsolved = quizRoles(stageId).filter(
    (r) => !quizSolved.has(quizKey(stageId, r)),
  );
  const quizCurrent = quizUnsolved.length
    ? quizUnsolved[quizSkip % quizUnsolved.length]
    : null;
  const quizTags =
    quiz === "on"
      ? new Set(
          actors
            .filter((a) => quizSolved.has(quizKey(stageId, a.role)))
            .map((a) => a.id),
        )
      : null;

  const resetQuizTurn = () => {
    setQuizResult(null);
    setQuizHints(0);
  };

  const answerQuiz = (id: string) => {
    if (quizResult?.ok || !quizCurrent) return;
    const a = actors.find((x) => x.id === id);
    if (!a) return;
    if (a.role === quizCurrent) {
      setQuizSolved((s) => new Set(s).add(quizKey(stageId, a.role)));
      siteMark("quiz", quizKey(stageId, a.role));
      setQuizResult({ ok: true, actorId: id });
    } else {
      setQuizResult({ ok: false, actorId: id });
    }
  };

  const changeStage = (id: StageId) => {
    setStageId(id);
    resetQuizTurn();
    setQuizSkip(0);
    setHazardId(null);
    setTruckId(null);
    // 自分を選んでいたら、次の段階でも自分を選んだままにする
    const meNext = ACTORS.find((a) => a.stage === id && a.role === "me");
    const keepMe = selectedActor?.role === "me" && !!meNext;
    setActorId(keepMe ? meNext!.id : null);
    setReveal(false);
    siteMark("stage", `s${id}`, keepMe ? ["me", `me${id}`] : undefined);
  };

  const pickActor = (id: string | null) => {
    setActorId(id);
    setMeTab("overview");
    const a = ACTORS.find((x) => x.id === id);
    if (a?.role === "me") siteMark("me", `me${a.stage}`);
  };

  const pickTruck = (id: string | null) => {
    setTruckId(id);
    if (id) siteMark("truck", id);
  };

  /** ガイドのステップに合わせて画面を切り替える */
  const apply = (a: Apply, key: string) => {
    setScreen(a.screen);
    setSite(null);
    setEditing(false);
    setQuiz("off");
    resetQuizTurn();
    if (a.screen === "industry") {
      setInd({ ...IND_DEFAULT, ...a.ind });
      return;
    }
    setMode(a.mode ?? "A");
    setStageId(a.stage ?? 1);
    setActorId(a.actor ?? null);
    setMeTab(a.meTab ?? "overview");
    setTruckId(a.truck ?? null);
    setHazardId(a.hazard ?? null);
    if (a.hazard) setFound((f) => new Set(f).add(a.hazard!));
    setReveal(false);
    setFocus(a.focus ?? null);
    setFocusKey(key);
  };

  const goStep = (chapter: number, step: number) => {
    setTour({ chapter, step });
    if (chapter >= 0) setCurrent(chapter);
    apply(
      tourOf(chapter).steps[step].apply,
      `${chapter}-${step}-${Date.now()}`,
    );
  };

  const finishChapter = (chapter: number) => {
    if (chapter < 0) {
      setTour(null);
      setInd(IND_DEFAULT);
      return;
    }
    const next = new Set(done).add(CHAPTERS[chapter].id);
    setDone(next);
    saveDone(next);
    // 演習がある章は、ガイドの次に演習へ
    if (entries[chapter]) openOverview(chapter, goPractice);
    else if (chapter < CHAPTERS.length - 1) startChapter(chapter + 1);
    else {
      setTour(null);
      setScreen("home");
    }
  };

  // 「現場で見る」：ガイドと演習の間に、現場の絵の上でやる短い課題
  const [site, setSite] = useState<{
    chapter: number;
    marks: Set<string>;
  } | null>(null);
  const siteTask = site ? SITE_TASKS[CHAPTERS[site.chapter].id] : null;
  /** 課題で数えるものなら数える。also は、同時に数える別の種類 */
  function siteMark(kind: string, key: string, also?: [string, string]) {
    if (!site || !siteTask) return;
    const add = [
      ...(siteTask.count === kind ? [key] : []),
      ...(also && siteTask.count === also[0] ? [also[1]] : []),
    ].filter((k) => !site.marks.has(k));
    if (!add.length) return;
    const marks = new Set([...site.marks, ...add]);
    setSite({ ...site, marks });
    if (marks.size >= siteTask.goal)
      actOn(site.chapter)((s) => ({
        ...s,
        progress: { ...s.progress, site: true },
      }));
  }
  function openSite(chapter: number) {
    const task = SITE_TASKS[CHAPTERS[chapter].id];
    setTour(null);
    apply(
      { screen: "site", mode: task.mode, stage: 1 },
      `site-${chapter}-${Date.now()}`,
    );
    setCurrent(chapter);
    if (task.quiz) {
      setQuiz("on");
      setQuizSolved(new Set());
      setQuizSkip(0);
    }
    setFound(new Set());
    setSite({
      chapter,
      marks: new Set(task.count === "stage" ? ["s1"] : []),
    });
  }

  const sideGuide = site && siteTask ? (
    <SiteCard
      task={siteTask}
      count={site.marks.size}
      onPractice={() => openOverview(site.chapter, goPractice)}
    />
  ) : tour ? (
    <SideCoach
      chapter={tour.chapter}
      step={tour.step}
      onStep={(i) => goStep(tour.chapter, i)}
      onFinish={() => finishChapter(tour.chapter)}
    />
  ) : current !== null ? (
    <SideFree chapter={current} onGuide={() => goStep(current, 0)} />
  ) : null;

  const screenName =
    screen === "industry"
      ? "構造図"
      : mode === "A"
        ? "職種マップ"
        : mode === "B"
          ? "危険探し"
          : "搬入・搬出";

  const goHome = () => {
    setTour(null);
    setSite(null);
    setScreen("home");
  };

  const patchHotspot = (id: string, patch: Partial<Hotspot>) => {
    const base = hazards.find((h) => h.id === id);
    if (!base) return;
    const next = {
      ...overrides,
      [id]: { x: base.x, y: base.y, r: base.r, ...patch },
    };
    setOverrides(next);
    saveOverrides(next);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>現場まるわかり</h1>
        </div>
        {screen !== "home" && (
          <>
            <button type="button" className="home-btn" onClick={goHome}>
              ← ホーム
            </button>
            {screen === "intro" ? (
              <div className="where">
                <strong>{tourLabel(intro)}</strong>
                <span className="screen-tag">はじめに</span>
              </div>
            ) : screen === "scene" && scene ? (
              <div className="where">
                <strong>{tourLabel(scene.chapter)}</strong>
                <span className="screen-tag">
                  {sceneWhere.mode === "guide"
                    ? "ガイド"
                    : OV_NAMES[sceneWhere.mode]}
                </span>
                {(sceneWhere.count || sceneWhere.mode === "practice") && (
                  <span className="where-count">
                    {sceneWhere.mode === "practice"
                      ? `クリア ${ovs[scene.chapter].progress.cleared.length} / ${SCENE_CHAPTERS[scene.chapter].MISSIONS.length}`
                      : sceneWhere.count}
                  </span>
                )}
              </div>
            ) : screen === "overview" ? (
              <div className="where">
                <strong>
                  {cur.course === FINAL
                    ? FINAL.title
                    : tourLabel(cur.course.chapter)}
                </strong>
                <span className="screen-tag">
                  {cur.course === FINAL
                    ? cur.mode === "result"
                      ? "結果"
                      : "問題"
                    : cur.mode === "guide" && cur.course.chapter > 0
                      ? "ガイド"
                      : OV_NAMES[cur.mode]}
                </span>
                {cur.mode === "practice" && (
                  <span className="where-count">
                    クリア {cur.progress.cleared.length} /{" "}
                    {cur.course.missions.length}
                  </span>
                )}
                {cur.mode === "test" && (
                  <span className="where-count">
                    {cur.qi + 1} / {cur.tests.length} 問目
                  </span>
                )}
              </div>
            ) : tour ? (
              <div className="where">
                <strong>{tourLabel(tour.chapter)}</strong>
                <span className="screen-tag">{screenName}</span>
                <span className="where-bar" aria-hidden="true">
                  {tourOf(tour.chapter).steps.map((_, i) => (
                    <i key={i} className={i <= tour.step ? "on" : undefined} />
                  ))}
                </span>
                <span className="where-count">
                  {tour.step + 1} / {tourOf(tour.chapter).steps.length}
                </span>
              </div>
            ) : (
              <div className="where">
                {current !== null && <strong>{tourLabel(current)}</strong>}
                <span className="screen-tag">
                  {site ? "現場で見る" : screenName}
                </span>
              </div>
            )}
          </>
        )}
        {EDIT_ALLOWED && screen === "site" && mode === "B" && (
          <button
            type="button"
            className="edit-toggle"
            aria-pressed={editing}
            onClick={() => {
              setEditing((e) => !e);
              setHazardId(null);
            }}
          >
            {editing ? "位置編集を終える" : "位置編集（開発用）"}
          </button>
        )}
      </header>

      {screen === "home" ? (
        <Home
          done={finished}
          entries={entries}
          onStart={startChapter}
          onIntro={openIntro}
          final={{
            open: finalOpen,
            passed: isPassed(finalState.progress, FINAL),
            best: finalState.progress.best,
            count: FINAL.testCount!,
            go: () => openOverview(finalAt, goTest),
          }}
          onScreen={(name) => {
            setTour(null);
            setCurrent(null);
            apply(
              name === "構造図"
                ? { screen: "industry" }
                : {
                    screen: "site",
                    mode:
                      name === "職種マップ"
                        ? "A"
                        : name === "危険探し"
                          ? "B"
                          : "C",
                    stage: 1,
                  },
              `screen-${name}-${Date.now()}`,
            );
            if (name === "職種マップ") setQuiz("on");
          }}
        />
      ) : screen === "intro" ? (
        <Intro
          chapter={intro}
          startLabel={
            entries[intro]
              ? overviewNext(entries[intro]!).label
              : `ガイドを始める（${CHAPTERS[intro].steps.length}ステップ ・ 約${CHAPTERS[intro].minutes}分）`
          }
          onStart={() => beginChapter(intro)}
          onHome={goHome}
        />
      ) : screen === "scene" && scene ? (
        <SceneLessonView
          key={scene.key}
          lesson={{
            chapter: scene.chapter,
            title: CHAPTERS[scene.chapter].title,
            guide: SCENE_CHAPTERS[scene.chapter].GUIDE,
            missions: SCENE_CHAPTERS[scene.chapter].MISSIONS,
            test: SCENE_CHAPTERS[scene.chapter].TEST,
          }}
          progress={ovs[scene.chapter].progress}
          onProgress={(p) =>
            actOn(scene.chapter)((s) => ({ ...s, progress: p }))
          }
          start={{ mode: scene.mode, mi: scene.mi }}
          onHome={goHome}
          onWhere={setSceneWhere}
          next={
            scene.chapter < CHAPTERS.length - 1
              ? {
                  title: CHAPTERS[scene.chapter + 1].title,
                  go: () => startChapter(scene.chapter + 1),
                }
              : null
          }
        />
      ) : screen === "overview" ? (
        <OverviewView
          s={cur}
          act={setCur}
          onHome={goHome}
          afterGuide={
            SITE_TASKS[cur.course.id]
              ? {
                  label: "現場で見る",
                  go: () => openSite(cur.course.chapter),
                }
              : undefined
          }
          onReview={(chapter, mi) =>
            openOverview(chapter, (s) => goMission(s, mi))
          }
          next={
            cur.course.chapter < CHAPTERS.length - 1
              ? {
                  title: CHAPTERS[cur.course.chapter + 1].title,
                  go: () => startChapter(cur.course.chapter + 1),
                }
              : cur.course.chapter === CHAPTERS.length - 1 && finalOpen
                ? {
                    title: FINAL.title,
                    label: `次へ：${FINAL.title}`,
                    go: () => openOverview(finalAt, goTest),
                  }
                : null
          }
        />
      ) : screen === "industry" ? (
        <IndustryView
          state={ind}
          onChange={(patch) => setInd((cur) => ({ ...cur, ...patch }))}
          onUsage={() => goStep(-1, 0)}
          guide={sideGuide}
          access={
            tour
              ? tour.chapter >= 0
                ? accessFor(tour.chapter, tour.step)
                : null
              : current !== null
                ? accessFor(current, null)
                : null
          }
        />
      ) : (
        <>
          <main className="stage-area">
            <Scene
              mode={mode}
              stage={stage}
              actors={actors}
              trucks={trucks}
              hazards={hazards}
              found={found}
              reveal={reveal}
              editing={editing}
              selectedId={
                mode === "A"
                  ? quiz === "on"
                    ? quizResult?.ok
                      ? quizResult.actorId
                      : null
                    : actorId
                  : mode === "C"
                    ? truckId
                    : hazardId
              }
              flow={flow}
              focus={focus}
              focusKey={focusKey}
              quizTags={mode === "A" ? quizTags : null}
              onHit={(id) => {
                setFound((f) => new Set(f).add(id));
                setHazardId(id);
                siteMark("hazard", id);
              }}
              onPickActor={
                mode === "A" && quiz === "on" ? answerQuiz : pickActor
              }
              onPickTruck={pickTruck}
              onSelect={setHazardId}
              onMove={(id, x, y) => patchHotspot(id, { x, y })}
            />
            <div className="side">
              {sideGuide}
              {mode === "C" ? (
                <TruckPanel
                  stage={stage}
                  trucks={trucks}
                  selected={selectedTruck}
                  onSelect={pickTruck}
                />
              ) : mode === "A" && quiz === "on" ? (
                <RoleQuiz
                  stage={stage}
                  actors={actors}
                  solved={quizSolved}
                  current={quizCurrent}
                  result={quizResult}
                  hints={quizHints}
                  onHint={() => setQuizHints((h) => h + 1)}
                  onNext={resetQuizTurn}
                  onSkip={() => {
                    setQuizSkip((k) => k + 1);
                    resetQuizTurn();
                  }}
                  onNextStage={
                    stageId < 7
                      ? () => changeStage((stageId + 1) as StageId)
                      : null
                  }
                  onFree={() => {
                    setQuiz("free");
                    pickActor(null);
                  }}
                />
              ) : mode === "A" ? (
                <RolePanel
                  stage={stage}
                  actors={actors}
                  selected={selectedActor}
                  tab={meTab}
                  onSelect={pickActor}
                  onTab={setMeTab}
                  onQuiz={
                    quiz === "free"
                      ? () => {
                          setQuiz("on");
                          pickActor(null);
                        }
                      : undefined
                  }
                />
              ) : editing ? (
                <HotspotEditor
                  hazards={hazards}
                  selectedId={hazardId}
                  onSelect={setHazardId}
                  onChange={patchHotspot}
                  onClear={() => {
                    setOverrides({});
                    saveOverrides({});
                  }}
                />
              ) : (
                <HazardPanel
                  stage={stage}
                  actors={actors}
                  hazards={hazards}
                  found={found}
                  selected={selectedHazard}
                  reveal={reveal}
                  onSelect={setHazardId}
                  onToggleReveal={() => setReveal((r) => !r)}
                  onReset={() => {
                    setFound(
                      (f) =>
                        new Set(
                          [...f].filter(
                            (id) => !hazards.some((h) => h.id === id),
                          ),
                        ),
                    );
                    setHazardId(null);
                  }}
                />
              )}
            </div>
          </main>

          <Timeline
            value={stageId}
            onChange={changeStage}
            badge={
              mode === "B"
                ? (id) => {
                    const list = HAZARDS.filter((h) => h.stage === id);
                    const n = list.filter((h) => found.has(h.id)).length;
                    return `${n}/${list.length}`;
                  }
                : mode === "A" && quiz === "on"
                  ? (id) => {
                      const list = quizRoles(id);
                      return `${list.filter((r) => quizSolved.has(quizKey(id, r))).length}/${list.length}`;
                    }
                  : mode === "A"
                    ? (id) =>
                        ACTORS.some((a) => a.stage === id && a.role === "me")
                          ? "● あなた"
                          : null
                    : (id) => `${TRUCKS.filter((t) => t.stage === id).length}台`
            }
          />
        </>
      )}
    </div>
  );
}
