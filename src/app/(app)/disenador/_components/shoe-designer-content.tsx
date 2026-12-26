"use client"

import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  RiCloseLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiImageAddLine,
  RiLoader4Line,
  RiMagicLine,
  RiRefreshLine,
} from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { runServerAction } from "@/lib/server-action"
import {
  DEFAULT_SHOE_DESIGN_PARAMS,
  optionLabel,
  SHOE_BACKGROUNDS,
  SHOE_INSTRUCTIONS_MAX,
  SHOE_MATERIALS,
  SHOE_SOLES,
  SHOE_TOES,
  SHOE_TYPES,
  SHOE_VIEWS,
  type ShoeDesignParams,
  type ShoeDesignRecord,
} from "@/lib/services/shoe-design.shared"
import {
  deleteShoeDesignAction,
  generateShoeDesignAction,
  listShoeDesignsAction,
} from "../_actions/shoe-design"

const SHOE_DESIGNS_QUERY_KEY = ["shoe-designs"] as const
const MAX_SKETCH_BYTES = 15 * 1024 * 1024

const selectClass =
  "border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h2>
  )
}

function SelectField({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: { value: string; label: string }[]
  disabled?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        className={selectClass}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"))
    reader.readAsDataURL(file)
  })
}

function designTitle(design: ShoeDesignRecord): string {
  return (
    design.name ||
    `${optionLabel(SHOE_TYPES, design.params.type)} · ${optionLabel(SHOE_MATERIALS, design.params.material)}`
  )
}

export function ShoeDesignerContent() {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [params, setParams] = useState<ShoeDesignParams>(
    DEFAULT_SHOE_DESIGN_PARAMS
  )
  const [name, setName] = useState("")
  const [sketch, setSketch] = useState<string | null>(null)
  const [sketchError, setSketchError] = useState<string | null>(null)
  const [baseDesign, setBaseDesign] = useState<ShoeDesignRecord | null>(null)
  const [currentId, setCurrentId] = useState<string | null>(null)

  const designsQuery = useQuery({
    queryKey: SHOE_DESIGNS_QUERY_KEY,
    queryFn: () => runServerAction(listShoeDesignsAction()),
    staleTime: 60_000,
  })
  const designs = designsQuery.data ?? []
  const current = designs.find((d) => d.id === currentId) ?? null

  const generateMutation = useMutation({
    mutationFn: () =>
      runServerAction(
        generateShoeDesignAction({
          params,
          name: name.trim() || undefined,
          sketchDataUrl: sketch ?? undefined,
          baseDesignId: sketch ? undefined : baseDesign?.id,
        })
      ),
    onSuccess: (design) => {
      if (!design) return
      queryClient.setQueryData<ShoeDesignRecord[]>(
        SHOE_DESIGNS_QUERY_KEY,
        (prev) => [design, ...(prev ?? [])]
      )
      setCurrentId(design.id)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => runServerAction(deleteShoeDesignAction(id)),
    onSuccess: (_, id) => {
      queryClient.setQueryData<ShoeDesignRecord[]>(
        SHOE_DESIGNS_QUERY_KEY,
        (prev) => (prev ?? []).filter((d) => d.id !== id)
      )
      if (currentId === id) setCurrentId(null)
      if (baseDesign?.id === id) setBaseDesign(null)
    },
  })

  const busy = generateMutation.isPending
  const setParam = <K extends keyof ShoeDesignParams>(
    key: K,
    value: ShoeDesignParams[K]
  ) => setParams((prev) => ({ ...prev, [key]: value }))

  const handleSketchFile = async (file: File | undefined) => {
    setSketchError(null)
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setSketchError("Subí una imagen PNG, JPG o WEBP")
      return
    }
    if (file.size > MAX_SKETCH_BYTES) {
      setSketchError("La imagen pesa más de 15 MB")
      return
    }
    setSketch(await readFileAsDataUrl(file))
    setBaseDesign(null)
  }

  const openDesign = (design: ShoeDesignRecord) => {
    setCurrentId(design.id)
    setParams(design.params)
  }

  const startVariation = (design: ShoeDesignRecord) => {
    setBaseDesign(design)
    setSketch(null)
    setParams(design.params)
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Diseñar calzado
        </h1>
        <p className="text-sm text-muted-foreground">
          Subí un boceto o elegí los parámetros y la IA genera tu modelo.
        </p>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-6 rounded-xl border bg-card p-4">
          <section className="space-y-3">
            <SectionTitle>1. Boceto (opcional)</SectionTitle>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                void handleSketchFile(event.target.files?.[0])
                event.target.value = ""
              }}
            />
            {sketch || baseDesign ? (
              <div className="relative overflow-hidden rounded-lg border bg-muted/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sketch ?? baseDesign?.imageUrl}
                  alt="Referencia"
                  className="aspect-[3/2] w-full object-contain"
                />
                <div className="flex items-center justify-between gap-2 border-t bg-background/90 px-2 py-1.5 text-xs">
                  <span className="truncate text-muted-foreground">
                    {sketch
                      ? "Boceto subido"
                      : `Variando: ${baseDesign ? designTitle(baseDesign) : ""}`}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={busy}
                    aria-label="Quitar referencia"
                    onClick={() => {
                      setSketch(null)
                      setBaseDesign(null)
                    }}
                  >
                    <RiCloseLine className="size-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  void handleSketchFile(event.dataTransfer.files?.[0])
                }}
                className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 text-sm text-muted-foreground transition-colors hover:bg-muted/40 disabled:opacity-50"
              >
                <RiImageAddLine className="size-6" />
                Subir boceto
                <span className="text-xs">PNG, JPG o WEBP · máx. 15 MB</span>
              </button>
            )}
            {sketchError ? (
              <p className="text-xs text-destructive">{sketchError}</p>
            ) : null}
          </section>

          <section className="space-y-3">
            <SectionTitle>2. Modelo</SectionTitle>
            <SelectField
              id="shoe-type"
              label="Tipo de calzado"
              value={params.type}
              options={SHOE_TYPES}
              disabled={busy}
              onChange={(v) => setParam("type", v)}
            />
            <SelectField
              id="shoe-material"
              label="Material"
              value={params.material}
              options={SHOE_MATERIALS}
              disabled={busy}
              onChange={(v) => setParam("material", v)}
            />
            <div className="space-y-1.5">
              <label htmlFor="shoe-colors" className="text-sm font-medium">
                Colores
              </label>
              <Input
                id="shoe-colors"
                value={params.colors}
                maxLength={120}
                disabled={busy}
                placeholder="Ej: blanco con detalles negros y suela crema"
                onChange={(event) => setParam("colors", event.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                id="shoe-sole"
                label="Suela"
                value={params.sole}
                options={SHOE_SOLES}
                disabled={busy}
                onChange={(v) => setParam("sole", v)}
              />
              <SelectField
                id="shoe-toe"
                label="Punta"
                value={params.toe}
                options={SHOE_TOES}
                disabled={busy}
                onChange={(v) => setParam("toe", v)}
              />
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle>3. Presentación</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                id="shoe-view"
                label="Vista"
                value={params.view}
                options={SHOE_VIEWS}
                disabled={busy}
                onChange={(v) => setParam("view", v)}
              />
              <SelectField
                id="shoe-background"
                label="Fondo"
                value={params.background}
                options={SHOE_BACKGROUNDS}
                disabled={busy}
                onChange={(v) => setParam("background", v)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="shoe-instructions"
                  className="text-sm font-medium"
                >
                  Instrucciones adicionales
                </label>
                <span className="text-xs text-muted-foreground">
                  {params.instructions.length}/{SHOE_INSTRUCTIONS_MAX}
                </span>
              </div>
              <Textarea
                id="shoe-instructions"
                value={params.instructions}
                maxLength={SHOE_INSTRUCTIONS_MAX}
                disabled={busy}
                rows={3}
                placeholder="Ej: costuras doradas, estilo vintage, lengüeta acolchada…"
                onChange={(event) =>
                  setParam("instructions", event.target.value)
                }
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="shoe-name" className="text-sm font-medium">
                Nombre (opcional)
              </label>
              <Input
                id="shoe-name"
                value={name}
                maxLength={80}
                disabled={busy}
                placeholder="Ej: Mokado Glow v2"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </section>

          <div className="space-y-2">
            <Button
              type="button"
              className="w-full"
              disabled={busy}
              onClick={() => generateMutation.mutate()}
            >
              {busy ? (
                <RiLoader4Line className="size-4 animate-spin" />
              ) : (
                <RiMagicLine className="size-4" />
              )}
              {busy ? "Generando…" : "Generar diseño"}
            </Button>
            {generateMutation.isError ? (
              <p className="text-xs text-destructive">
                {generateMutation.error instanceof Error
                  ? generateMutation.error.message
                  : "No se pudo generar el diseño"}
              </p>
            ) : null}
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-3">
          <div className="relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden rounded-xl border bg-card">
            {busy ? (
              <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                <RiLoader4Line className="size-8 animate-spin" />
                Generando tu diseño… puede tardar hasta un minuto.
              </div>
            ) : current ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.imageUrl}
                alt={designTitle(current)}
                className="size-full object-contain"
              />
            ) : (
              <p className="px-6 text-center text-sm text-muted-foreground">
                Tu diseño aparecerá aquí. Hacé clic en «Generar diseño» para
                empezar.
              </p>
            )}
          </div>

          {current && !busy ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-medium">
                {designTitle(current)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => startVariation(current)}
                >
                  <RiRefreshLine className="size-4" />
                  Variar este diseño
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <a href={current.imageUrl} target="_blank" rel="noreferrer">
                    <RiDownloadLine className="size-4" />
                    Abrir / descargar
                  </a>
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Mis diseños</h2>
        {designsQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[3/2] w-full rounded-lg" />
            ))}
          </div>
        ) : designs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no generaste diseños.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {designs.map((design) => (
              <div
                key={design.id}
                className={cn(
                  "group relative overflow-hidden rounded-lg border bg-card",
                  design.id === currentId && "ring-2 ring-primary"
                )}
              >
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={() => openDesign(design)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={design.imageUrl}
                    alt={designTitle(design)}
                    loading="lazy"
                    className="aspect-[3/2] w-full bg-muted/30 object-contain"
                  />
                  <div className="space-y-0.5 px-2 py-1.5">
                    <p className="truncate text-xs font-medium">
                      {designTitle(design)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(design.createdAt).toLocaleDateString("es-PE", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  className="absolute top-1.5 right-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                  disabled={deleteMutation.isPending}
                  aria-label="Eliminar diseño"
                  onClick={() => {
                    if (window.confirm("¿Eliminar este diseño?")) {
                      deleteMutation.mutate(design.id)
                    }
                  }}
                >
                  <RiDeleteBinLine className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
