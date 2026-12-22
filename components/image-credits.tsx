import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { samples } from "@/lib/catalog";

const pexels = [
  ["coat", "João Vítor Heinrichs", "8223469"],
  ["city", "Mert Coşkun", "33402318"],
  ["blazer", "Mert Coşkun", "33402058"],
  ["bag", "Merve Çetin", "20380733"],
  ["portrait", "Achi Murusidze", "33242320"],
  ["campaign", "Andrea Piacquadio", "894077"],
  ["trench", "Oz Art", "12813760"],
  ["leather", "Matheus Bertelli", "18999343"],
  ["walk", "Vlada Karpovich", "9968479"],
  ["silhouette", "Rio Kuncoro", "3035875"],
];

const unsplash = [
  ["rowan", "1585487000160-6ebcfceb0d03"],
  ["cloud", "1581044777550-4cfa60707c03"],
  ["pearl", "1611085583191-a3b181a88401"],
  ["avenue", "1539109136881-3be0616acf4b"],
  ["isla", "1515372039744-b8f02a3ae446"],
  ["moto", "1551028719-00167b16eac5"],
  ["denim", "1596755094514-f87e34085b2c"],
  ["dune", "1594633312681-425c7b97ccd1"],
  ["arc", "1584917865442-de89df76afd3"],
  ["tide", "1539008835657-9e8e9680c956"],
  ["iris", "1535632066927-ab7c9ab60908"],
  ["bloom", "1543163521-1bf539c55dd2"],
];

const sources = [
  {
    name: "Pexels",
    photos: pexels.map(([file, author, id]) => ({
      file,
      author,
      url: `https://www.pexels.com/photo/${id}/`,
    })),
  },
  {
    name: "Unsplash",
    photos: unsplash.map(([file, id]) => ({
      file,
      author: "",
      url: `https://images.unsplash.com/photo-${id}?w=1000&q=85&fit=crop&fm=jpg`,
    })),
  },
];

export function ImageCredits() {
  return (
    <>
      <p>
        Thank you to the photographers behind Veyra’s lookbook and collection.
      </p>
      {sources.map(({ name, photos }) => (
        <section className="photo-credits" key={name}>
          <h3>{name}</h3>
          {photos.map(({ file, author, url }) => {
            const image = `/${file}.jpg`;
            const title =
              samples.find((item) => item.image === image)?.name ??
              (file === "city" ? "On the street" : "Out of town");
            return (
              <a
                key={file}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Image src={image} alt="" width={44} height={54} unoptimized />
                <span>
                  {author || title}
                  <small>{author ? title : "View source image"}</small>
                </span>
                <ArrowUpRight size={16} aria-hidden />
              </a>
            );
          })}
        </section>
      ))}
    </>
  );
}
