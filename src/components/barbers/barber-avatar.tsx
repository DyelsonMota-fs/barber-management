import Image from "next/image";

type Props = {
  name: string;
  photoUrl: string | null;
  size?: "md" | "lg";
};

export function BarberAvatar({ name, photoUrl, size = "md" }: Props) {
  const dimension = size === "lg" ? "h-24 w-24 text-2xl" : "h-10 w-10 text-sm";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  if (!photoUrl) {
    return (
      <span
        aria-hidden="true"
        className={`${dimension} inline-flex shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 font-semibold text-amber-300`}
      >
        {initials || "?"}
      </span>
    );
  }

  return (
    <Image
      src={photoUrl}
      alt={`Foto de ${name}`}
      width={size === "lg" ? 96 : 40}
      height={size === "lg" ? 96 : 40}
      unoptimized
      className={`${dimension} shrink-0 rounded-full border border-zinc-700 object-cover`}
    />
  );
}
