import { AppPageScrollShell } from "@/components/app-page-scroll-shell"
import { ShoeDesignerContent } from "./_components/shoe-designer-content"

export const metadata = {
  title: "Diseñar calzado | Marketing",
  description: "Crea modelos de calzado con IA a partir de un boceto o parámetros",
}

// La generación de imagen puede tardar más de un minuto.
export const maxDuration = 300

export default function ShoeDesignerPage() {
  return (
    <AppPageScrollShell>
      <ShoeDesignerContent />
    </AppPageScrollShell>
  )
}
