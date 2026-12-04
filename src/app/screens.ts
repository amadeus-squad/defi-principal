import type { ComponentType } from 'react'
import type {
  Achievement,
  DetailMode,
  FilterKind,
  MuseumFilter,
  MuseumProgress,
  RenderMode,
} from './contracts'

export interface MuseumCatalogue {
  achievements: readonly Achievement[]
  getGroup(filter: MuseumFilter): readonly Achievement[]
}

export interface ExhibitionScreenProps {
  achievements: readonly Achievement[]
  onSelect(id: string): void
}

export interface MuseumControlsProps {
  mode: RenderMode
  progress: MuseumProgress
  roomProgress: MuseumProgress | null
  canReturn: boolean
  onModeChange(mode: RenderMode): void
  onReturn(): void
  onResetProgress(): void
}

export interface MuseumDetailsProps {
  achievement: Achievement
  mode: DetailMode
  restored: boolean
  onOpenBook(): void
  onClose(): void
  onRestore(): void
  onSelectRelated(id: string): void
}

export interface MuseumScreens {
  Landing: ComponentType<{ mode: RenderMode; onExplore(): void }>
  Gate: ComponentType<{ mode: RenderMode; onExplore(): void }>
  Discovery: ComponentType<{
    mode: RenderMode
    revealing: boolean
    onStartRevelation(): void
    onRevealFuture(): void
    onSkip(): void
  }>
  Map: ComponentType<{
    mode: RenderMode
    kind: FilterKind
    achievements: readonly Achievement[]
    onOpenGroup(value: string): void
  }>
  Room: ComponentType<ExhibitionScreenProps & {
    filter: MuseumFilter
    mode: RenderMode
    onBack(): void
    onOpenBook?(id: string): void
  }>
  List: ComponentType<ExhibitionScreenProps & { onBack?(): void }>
  Ending: ComponentType<{ mode: RenderMode; returning: boolean; onReturnComplete(): void }>
  Controls?: ComponentType<MuseumControlsProps>
  Details?: ComponentType<MuseumDetailsProps>
}
