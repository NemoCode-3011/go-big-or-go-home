import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { HomeCategory } from "@/types/catalogue";
import SectionHeading from "./SectionHeading";

// Each card's place in the bento grid and how its text and picture are arranged inside it,
// in the order the API returns categories.
// row = text left, picture right. col = text on top, picture below.
const TILES = [
  { span: "col-span-2 row-span-2", layout: "flex-col", big: true }, // Consoles: the big tile on every screen size, // Consoles: wide on phones, tall on desktop
  { span: "col-span-2", layout: "flex-row", big: false }, // Video Games
  { span: "", layout: "flex-col", big: false }, // Controllers
  { span: "", layout: "flex-col", big: false }, // PCs & Components
  { span: "col-span-2", layout: "flex-row", big: false }, // Peripherals: wide on every screen size
  { span: "col-span-2", layout: "flex-row", big: false }, // Accessories: wide on every screen size
];
const TINTS = ["bg-[#dcecff]", "bg-[#e8e3ff]", "bg-[#dff6f8]"];

type CategoryShowcaseProps = { categories: HomeCategory[] | undefined };

export default function CategoryShowcase({
  categories,
}: CategoryShowcaseProps) {
  return (
    <section
      aria-labelledby="cats-title"
      className="container-page section-space"
    >
      <SectionHeading
        id="cats-title"
        title="Shop by category"
        intro="From the console in the living room to the GPU in the rig."
        link={{ to: "/shop", label: "All products" }}
      />
      <ul className="grid auto-rows-[200px] grid-cols-2 gap-3 sm:auto-rows-[220px] lg:grid-cols-4 lg:gap-5">
        {categories
          ? categories.map((c, i) => {
              const tile = TILES[i] ?? TILES[2]; // any extra category later just becomes a small tile
              return (
                <li key={c.slug} className={tile.span}>
                  <CategoryTile
                    category={c}
                    layout={tile.layout}
                    big={tile.big}
                    tint={TINTS[i % TINTS.length]}
                  />
                </li>
              );
            })
          : TILES.map((t, i) => (
              <li
                key={i}
                className={`animate-pulse rounded-[28px] ${t.span} ${TINTS[i % TINTS.length]}`}
              />
            ))}
      </ul>
    </section>
  );
}

type CategoryTileProps = {
  category: HomeCategory;
  layout: string;
  big: boolean;
  tint: string;
};

function CategoryTile({ category, layout, big, tint }: CategoryTileProps) {
  const isGames = category.slug === "video-games";

  return (
    <Link
      to={`/c/${category.slug}`}
      className={`group relative isolate flex size-full gap-3 overflow-hidden rounded-[28px] p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-6 ${layout} ${isGames ? "bg-navy text-ice" : tint}`}
    >
      {/* Text zone: never shares space with the picture */}
      <div className="flex shrink-0 flex-col justify-between gap-3 sm:basis-auto">
        <h3
          className={`max-w-[8em] font-display leading-[.92] uppercase ${big ? "text-[32px] sm:text-[48px]" : "text-[22px] sm:text-[30px]"}`}
        >
          {category.name}
        </h3>
        <span className="inline-flex items-center gap-2 text-sm font-semibold">
          Shop now{" "}
          <ArrowRight
            size={16}
            className="transition group-hover:translate-x-1"
          />
        </span>
      </div>

      {category.imageUrl &&
        (isGames ? (
          // Games only have screenshots: fill the whole card and shade the left so the text stays readable
          <>
            <img
              src={category.imageUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-10 size-full object-cover transition duration-700 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-linear-to-r from-navy/90 via-navy/50 to-transparent"
            />
          </>
        ) : (
          // Picture zone: takes whatever space is left and centres the product in it.
          // Multiply hides the photo's white background against the tint.
          <div className="relative min-h-0 min-w-0 flex-1">
            <img
              src={category.imageUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-contain mix-blend-multiply transition duration-500 group-hover:scale-110 group-hover:-rotate-2"
            />
          </div>
        ))}
    </Link>
  );
}
