/**
 * GitHub module — open issues and pull requests, newest commits and releases of
 * followed repositories, as a side bubble next to the island and a tab with one
 * list per kind, each repo unfolding into its newest entries. Backend
 * counterpart: `src-tauri/src/providers/github/`.
 */
import { GitHubIcon } from "../../components/icons";
import { useProvider } from "../../core/bridge";
import { useSetting, useSettings } from "../../core/settings";
import type { IslandModule, ModuleView } from "../../core/types";
import { useNow } from "../ai-agents/common/format";
import { GithubBubble } from "./components/GithubBubble";
import { GithubPanel } from "./components/GithubPanel";
import { GithubSettings } from "./components/GithubSettings";
import { actionStatus, freshNews } from "./repo";
import { githubSettings } from "./settings";
import type { GithubState } from "./types";
import { githubView, listHeight } from "./view";

/** Header above the list, and paddings. */
const CHROME = 70;
/** Taller lists scroll. */
const MAX_LIST = 300;

export const githubModule: IslandModule = {
	id: "github",
	title: "github.title",
	settingsIcon: <GitHubIcon size={15} />,
	settings: Object.values(githubSettings),
	SettingsSection: GithubSettings,
	settingsSectionCards: true,
	useView(): ModuleView {
		const state = useProvider<GithubState>("github");
		const settings = useSettings();
		const showBubble = useSetting(githubSettings.showBubble);
		const { kind, expanded } = githubView.use();
		const now = useNow(60_000, !!state?.news.length);

		const repos = state?.repos ?? [];
		const total = repos.reduce((n, r) => n + (r.issues?.count ?? 0), 0);
		const loaded = repos.some((r) => r.issues != null || r.actions != null);
		const running = repos.reduce(
			(n, r) => n + (r.actions?.items.filter((e) => actionStatus(e.id) === "running").length ?? 0),
			0,
		);
		const failures = repos.filter(
			(r) => r.actions?.items[0] && actionStatus(r.actions.items[0].id) === "failure",
		).length;
		const news = freshNews(state, now, settings);
		const newest = news[0];

		return {
			active: false,
			priority: 0,
			icon: <GitHubIcon size={16} />,
			ambient:
				showBubble && loaded ? (
					<GithubBubble count={total} fresh={!!newest} running={running} failures={failures} />
				) : undefined,
			expanded: <GithubPanel state={state} news={news} />,
			expandedSize: { width: 560, height: CHROME + Math.min(listHeight(repos, kind, expanded), MAX_LIST) },
			activityKey: newest ? `${newest.kind}:${newest.repo}:${newest.item.id}` : undefined,
		};
	},
};
