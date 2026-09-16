import { redirect } from "next/navigation";

/**
 * L'écran développeur a déménagé dans la console.
 *
 * La redirection reste : des liens et des signets existent dans la nature, et
 * une page morte est une mauvaise façon d'annoncer un déménagement.
 */
export default function DevelopersPage() {
  redirect("/console/cles");
}
