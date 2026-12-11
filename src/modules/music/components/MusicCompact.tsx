import { AnimatePresence, motion } from "motion/react";
import { Marquee } from "../../../components/Marquee";
import { cn } from "../../../core/cn";
import type { MusicLayout } from "../../../core/musicLayout";
import { formatTime, type MusicState, useLivePosition } from "../hooks/useMusic";
import { Artwork } from "./Artwork";
import { Visualizer } from "./Visualizer";

/** Left slot of the compact pill: artwork + title over a dimmed artist line. */
export function MusicCompactLeft({ music, layout }: { music: MusicState; layout: MusicLayout }) {
	const standard = layout.size === "standard";
	return (
		<>
			<Artwork src={music.thumbnail} size={layout.art} radius={standard ? 7 : 5} trackKey={music.title} />
			{(layout.title || layout.artist) && (
				<AnimatePresence mode="popLayout" initial={false}>
					<motion.div
						key={`${music.title}|${music.artist}`}
						className="flex max-w-47.5 min-w-0 flex-col"
						style={standard ? undefined : { fontSize: layout.font }}
						initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
						animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
						exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
						transition={{ duration: 0.25 }}
					>
						{layout.title && (
							<Marquee
								text={music.title}
								className={cn("font-semibold text-text", standard ? "text-[12.5px]/[1.25]" : "text-[1em]/[1.1]")}
							/>
						)}
						{layout.artist && music.artist && (
							<Marquee
								text={music.artist}
								className={cn("font-medium text-text-dim", standard ? "text-[10.5px]/[1.25]" : "text-[0.84em]/[1.1]")}
							/>
						)}
					</motion.div>
				</AnimatePresence>
			)}
		</>
	);
}

/** Right slot: live playback position + optional visualizer. */
export function MusicCompactRight({
	music,
	accent,
	showVisualizer,
	layout,
}: {
	music: MusicState;
	accent: string;
	showVisualizer: boolean;
	layout: MusicLayout;
}) {
	const position = useLivePosition(music);
	const standard = layout.size === "standard";
	return (
		<>
			{layout.elapsed && (
				<span
					className={cn(
						"shrink-0 whitespace-nowrap text-[12px] font-semibold text-text-dim tabular-nums",
						!music.playing && "text-text-faint",
					)}
					style={standard ? undefined : { fontSize: Math.min(layout.font, 13) }}
				>
					{formatTime(position)}
				</span>
			)}
			{showVisualizer && (
				<Visualizer
					playing={music.playing}
					color={accent}
					height={standard ? 22 : Math.min(20, layout.height - 10)}
					barWidth={standard ? 3 : 2.5}
				/>
			)}
		</>
	);
}
