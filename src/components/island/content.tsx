import type { ReactNode } from "react";
import type { Appearance } from "../../core/appearance";
import { cn } from "../../core/cn";
import { type IslandController, LAUNCHER } from "../../core/useIslandController";
import { IdleClock } from "../IdleClock";
import { activityClockTimer } from "./activityClock";
import { PLUGIN_PANEL_CHROME, type Variant } from "./geometry";
import { Launcher } from "./Launcher";
import { Tabs } from "./Tabs";

/**
 * What fills the island in its current mode. `key` changes whenever the
 * content does, so the swap animates.
 */
export function islandContent(ctl: IslandController, look: Appearance, v: Variant): { key: string; node: ReactNode } {
	const { mode, primary, focused } = ctl;
	const windows = look.style === "windows";

	if (mode === "compact" && primary?.view.compact) {
		const small = primary.module.id === "music" && look.musicLayout?.size !== "standard" ? look.musicLayout : undefined;
		if (look.activityClock) {
			const position = look.clockPosition;
			const timer = activityClockTimer(ctl.entries, mode, look);
			const timerIsPrimary = timer?.module.id === primary.module.id;
			const left = (
				<div className={cn("flex min-w-0 items-center overflow-hidden", small ? "gap-1" : "gap-2")}>
					{primary.view.compact.left}
				</div>
			);
			const right = (
				<div className={cn("flex min-w-0 items-center justify-end", small ? "gap-1" : "gap-2")}>
					{!timerIsPrimary && primary.view.compact.right}
				</div>
			);
			const clock = (
				<div className={cn("shrink-0 whitespace-nowrap", small?.size === "custom" ? "w-19" : small ? "w-16" : "w-21")}>
					{timer ? (
						<button
							type="button"
							className="grid w-full min-w-0 place-items-center overflow-hidden"
							onClick={(event) => {
								event.stopPropagation();
								ctl.expand(timer.module.id);
							}}
						>
							{timer.view.compact?.right}
						</button>
					) : (
						<IdleClock fontSize={small?.clock} />
					)}
				</div>
			);
			return {
				key: `compact:${primary.module.id}`,
				node: (
					<div
						className={cn(
							"grid h-full items-center",
							small ? "gap-1 px-2" : "gap-2 px-3",
							position === "left"
								? "grid-cols-[auto_minmax(0,1fr)_auto]"
								: position === "right"
									? "grid-cols-[minmax(0,1fr)_auto_auto]"
									: "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
						)}
					>
						{position === "left" && clock}
						{left}
						{position === "center" && clock}
						{right}
						{position === "right" && clock}
					</div>
				),
			};
		}
		return {
			key: `compact:${primary.module.id}`,
			node: (
				<div className={cn("flex h-full items-center justify-between", small ? "gap-1 px-2" : "pr-3 pl-2")}>
					<div className={cn("flex min-w-0 items-center", small ? "gap-1" : "gap-2")}>{primary.view.compact.left}</div>
					<div className={cn("flex min-w-0 items-center justify-end", small ? "gap-1" : "gap-2")}>
						{primary.view.compact.right}
					</div>
				</div>
			),
		};
	}

	if ((mode === "expanded" || mode === "peek") && (focused || ctl.launcher)) {
		const pluginPanel = !ctl.launcher && !!focused?.module.plugin?.def.panel;
		const chrome = PLUGIN_PANEL_CHROME;
		const bottomTabs = mode === "expanded" && v.tabsAtBottom;
		const tabs = mode === "expanded" && (
			<Tabs
				entries={ctl.tabs}
				current={ctl.tab}
				onSelect={ctl.setTab}
				iconsOnly={windows}
				bottom={v.tabsAtBottom}
				transition={v.shellSpring}
				extra={ctl.launcher ? undefined : focused?.view.tabBarExtra}
				pinned={ctl.pinned}
				onPin={ctl.setPinned}
			/>
		);
		return {
			key: ctl.launcher ? `big:${LAUNCHER}` : `big:${focused?.module.id}`,
			node: (
				<div
					className={cn("flex h-full flex-col px-5 pt-3.5 pb-4.5", v.tabsAtBottom && "pb-2")}
					style={
						pluginPanel
							? { paddingTop: chrome.top, paddingBottom: bottomTabs ? chrome.bottomWithTabs : chrome.bottom }
							: undefined
					}
				>
					{!v.tabsAtBottom &&
						(pluginPanel && tabs ? (
							<div className="shrink-0" style={{ height: chrome.topTabs }}>
								{tabs}
							</div>
						) : (
							tabs
						))}
					<div className={cn("min-h-0 flex-1", pluginPanel && "overflow-hidden")}>
						{ctl.launcher ? <Launcher entries={ctl.entries} onSelect={ctl.setTab} /> : focused?.view.expanded}
					</div>
					{v.tabsAtBottom &&
						(pluginPanel && tabs ? (
							<div className="shrink-0" style={{ height: chrome.bottomTabs }}>
								{tabs}
							</div>
						) : (
							tabs
						))}
				</div>
			),
		};
	}

	// The taskbar has its own clock: at rest the island is just its glyph, a tiny island.
	if (v.docked && (mode === "idle" || mode === "swallowed")) {
		return {
			key: "dock",
			node: (
				<div className="grid h-full place-items-center">
					<span className="h-2 w-5 rounded-full bg-white/80 shadow-[0_0_0_1px_rgba(255,255,255,0.12)]" />
				</div>
			),
		};
	}

	if (windows && look.idleClock && (mode === "idle" || mode === "swallowed")) {
		return { key: "clock", node: <IdleClock /> };
	}

	return { key: "idle", node: null };
}
