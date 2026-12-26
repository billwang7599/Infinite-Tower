import type { ButtonHTMLAttributes } from "react";

export function MenuButton({ className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={
        "group flex cursor-pointer items-center gap-4 bg-linear-to-r from-cinnabar/15 to-transparent to-60% py-1 pr-10 "
        + "pl-1 text-2xl font-normal tracking-[0.26em] uppercase transition-[opacity,--tw-gradient-from,letter-spacing] "
        + "duration-200 ease-out enabled:hover:from-cinnabar/30 enabled:hover:tracking-[0.3em] "
        + "enabled:active:from-cinnabar/40 disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none "
        + className
      }
    >
      <span
        className={
          "h-[22px] w-1 bg-cinnabar transition-[height,box-shadow] duration-200 ease-out group-enabled:group-hover:h-7 "
          + "group-enabled:group-hover:shadow-[0_0_12px_#d9583c99]"
        }
      />
      {children}
    </button>
  );
}
