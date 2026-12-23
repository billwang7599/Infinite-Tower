/**
 * Who you are, before the tower gives you a body: a soft light (the soul from our world, plan/lore.md) over the name
 * as it's typed. No face or avatar: everyone shares one body, and pictures of players are anonymous.
 */
export function SoulMark({ name, still }: { name: string; still: boolean }) {
  return (
    <figure id="creation-soul" aria-hidden className="relative flex flex-col items-center gap-7">
      <div className="relative size-40 [@media(min-height:820px)]:size-48">
        <span className={`absolute inset-0 rounded-full bg-radial from-gilt/35 via-gilt/10 to-transparent to-70% ${
          still ? "" : "animate-breathe [animation-duration:5s]"
        }`} />
        <span className="absolute inset-[30%] rounded-full bg-radial from-white from-20% via-[#f6ead0] to-gilt/0 to-75%" />
        <span className="absolute inset-[18%] rounded-full border border-gilt/30" />
        <span className="absolute inset-[6%] rotate-45 border border-gilt/15" />
      </div>
      <figcaption className="flex min-h-10 flex-col items-center">
        <span className="text-[28px]/10 tracking-[0.18em] text-ink uppercase">{name.trim() || "\u00a0"}</span>
        <span className="mt-2 h-px w-56 bg-linear-to-r from-transparent via-gilt/60 to-transparent" />
      </figcaption>
    </figure>
  );
}
