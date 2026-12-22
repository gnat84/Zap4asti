import type { Part } from '@/types'

export interface ImagePartInput extends Part {
  workshop_name?: string
  section_id?: string | null
  section_name?: string
  line_name?: string
}

export interface GroupedImageItem<TPart extends ImagePartInput = ImagePartInput> {
  part: TPart
  imageName?: string | null
  path: string
  createdAt: string | null
}

export interface GroupedImageLine<TPart extends ImagePartInput = ImagePartInput> {
  lineId: string
  lineName: string
  totalCount: number
  items: Array<GroupedImageItem<TPart>>
}

export interface GroupedImageSection<TPart extends ImagePartInput = ImagePartInput> {
  sectionKey: string
  sectionId: string | null
  sectionName: string
  isNoSection: boolean
  totalCount: number
  lines: Array<GroupedImageLine<TPart>>
}

export interface GroupedImageWorkshop<TPart extends ImagePartInput = ImagePartInput> {
  workshopId: string
  workshopName: string
  totalCount: number
  sections: Array<GroupedImageSection<TPart>>
}

export const NO_SECTION_KEY = '__no_section__'

/**
 * Group part system images into Workshop -> Section (or "Без участка") -> Line
 * with image counts at each level and optional search filtering.
 */
export function groupImagePartsByLocation<TPart extends ImagePartInput>(
  imageParts: TPart[],
  searchQuery = ''
): Array<GroupedImageWorkshop<TPart>> {
  const q = searchQuery.trim().toLowerCase()
  const wsMap = new Map<string, GroupedImageWorkshop<TPart>>()

  for (const part of imageParts) {
    const images = (part.images ?? []).filter((img) => img.path && img.path.trim() !== '')
    if (images.length === 0) continue

    for (const img of images) {
      if (q) {
        const hay = [
          part.workshop_name ?? '',
          part.section_name ?? '',
          part.line_name ?? '',
          part.name,
          part.model ?? '',
          img.name ?? '',
          img.path,
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) continue
      }

      const wsId = part.workshop_id
      let wsGroup = wsMap.get(wsId)
      if (!wsGroup) {
        wsGroup = {
          workshopId: wsId,
          workshopName: part.workshop_name || 'Цех',
          totalCount: 0,
          sections: [],
        }
        wsMap.set(wsId, wsGroup)
      }

      const hasSection = Boolean(part.section_id || part.section_name)
      const secKey = hasSection
        ? `${wsId}::${part.section_id || part.section_name}`
        : `${wsId}::${NO_SECTION_KEY}`
      let secGroup = wsGroup.sections.find((s) => s.sectionKey === secKey)
      if (!secGroup) {
        secGroup = {
          sectionKey: secKey,
          sectionId: part.section_id ?? null,
          sectionName: hasSection ? (part.section_name || 'Участок') : 'Без участка (прямые линии)',
          isNoSection: !hasSection,
          totalCount: 0,
          lines: [],
        }
        wsGroup.sections.push(secGroup)
      }

      let lineGroup = secGroup.lines.find((l) => l.lineId === part.line_id)
      if (!lineGroup) {
        lineGroup = {
          lineId: part.line_id,
          lineName: part.line_name || 'Линия',
          totalCount: 0,
          items: [],
        }
        secGroup.lines.push(lineGroup)
      }

      lineGroup.items.push({
        part,
        imageName: img.name,
        path: img.path,
        createdAt: img.created_at,
      })
      lineGroup.totalCount += 1
      secGroup.totalCount += 1
      wsGroup.totalCount += 1
    }
  }

  const result = Array.from(wsMap.values())
  result.sort((a, b) => a.workshopName.localeCompare(b.workshopName, 'ru'))
  result.forEach((ws) => {
    ws.sections.sort((a, b) => {
      if (a.isNoSection !== b.isNoSection) return a.isNoSection ? 1 : -1
      return a.sectionName.localeCompare(b.sectionName, 'ru')
    })
    ws.sections.forEach((sec) => {
      sec.lines.sort((a, b) => a.lineName.localeCompare(b.lineName, 'ru'))
    })
  })
  return result
}
