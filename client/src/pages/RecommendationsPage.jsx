import { useMemo, useState } from "react";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function RecommendationsPage() {
  const { weather, plots, completedTasks, toggleTaskDone } = useFarmData();
  const { lang, t } = useLanguage();
  const r = t.recommendations;
  const p = t.precision;
  const isHi = lang === "hi";

  const [filter, setFilter] = useState("all");

  const rainNext = weather?.forecast?.[1]?.rainProb ?? 0;
  const humidity = weather?.current?.humidity ?? 60;

  const tasks = useMemo(() => {
    const items = [];
    for (const plot of plots) {
      if (plot.moisture < 40) {
        items.push({
          id: `irrigate-${plot.id}`,
          category: p.irrigation,
          priority: "high",
          title: isHi
            ? `${plot.name} (${plot.crop}) की नमी ${plot.moisture}% है — कल सुबह 6:00 बजे सिंचाई करें`
            : `${plot.name} (${plot.crop}) moisture is ${plot.moisture}% — irrigate tomorrow at 6:00 AM`,
        });
      }
    }

    if (rainNext >= 60) {
      items.push({
        id: "delay-spray-rain",
        category: p.pest,
        priority: "high",
        title: isHi
          ? `कल ${rainNext}% बारिश संभावना — उर्वरक और कीटनाशक छिड़काव स्थगित करें`
          : `${rainNext}% rain expected tomorrow — hold fertilizer & foliar spraying`,
      });
    } else {
      items.push({
        id: "npk-window",
        category: p.fertilizer,
        priority: "medium",
        title: isHi
          ? "अनुकूल शुष्क मौसम — संतुलित NPK 19:19:19 (25 kg/acre) डालें"
          : "Dry weather window available — apply balanced NPK 19:19:19 (25 kg/acre)",
      });
    }

    items.push({
      id: "scouting-trap",
      category: p.pest,
      priority: humidity >= 75 ? "high" : "low",
      title: isHi
        ? "फसल पत्तियों में माहू व फफूंद की साप्ताहिक जांच करें"
        : "Inspect undersides of leaves for aphids and early blight lesions",
    });

    return items;
  }, [plots, rainNext, humidity, isHi, p]);

  const visible = tasks.filter((task) => {
    if (filter === "high") return task.priority === "high";
    if (filter === "completed") return completedTasks.includes(task.id);
    return true;
  });

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{r.title}</h1>
          <p className="page-subtitle">{r.subtitle}</p>
        </div>
        <div className="filter-tabs">
          <button type="button" className={`btn ${filter === "all" ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter("all")}>
            {r.all}
          </button>
          <button type="button" className={`btn ${filter === "high" ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter("high")}>
            {r.high}
          </button>
          <button type="button" className={`btn ${filter === "completed" ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter("completed")}>
            {r.completed}
          </button>
        </div>
      </div>

      <div className="stack-list">
        {visible.map((task) => {
          const isDone = completedTasks.includes(task.id);
          return (
            <div key={task.id} className="card task-row">
              <div>
                <span className={`badge ${task.priority === "high" ? "badge-red" : "badge-green"}`}>
                  {task.category}
                </span>
                <p className={`task-title ${isDone ? "task-done" : ""}`}>{task.title}</p>
              </div>
              <button
                type="button"
                className={`btn ${isDone ? "btn-outline" : "btn-primary"}`}
                onClick={() => toggleTaskDone(task.id)}
              >
                {isDone ? `✓ ${r.done}` : r.markDone}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
