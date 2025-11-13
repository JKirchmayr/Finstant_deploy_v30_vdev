export type Role =
  | 'user'
  | 'assistant'
  | 'system'
  | 'list_builder'
  | 'data'
  | 'inline_card'
  | 'inline_list_card'

export type Source = {
  id: number
  title: string
  url: string
  favicon: string
  content_preview: string
}

export type InlineCardData = {
  name: string
  city: string
  country: string
  website: string
  logo: string
  type: 'company' | 'investor' | 'list'
}

export type InlineListCardData = {
  title: string
  estimated_list_item_count: number
  time: string
  type: string
}

export type Message = {
  id: string
  role: Role
  content: string
  data?: any
  sources?: Source[]
  createdAt?: Date
  loading?: boolean
}

export type EntityData = {
  NAME: string
  WEBSITE?: string
  LOGO?: string
  INDUSTRY?: string
  LOCATIONS?: string
  EMPLOYEES?: number
  DESCRIPTION?: string
  REVENUE?: string
  PRODUCTS?: string
  EVALUATIONS?: Evaluation[]
  hq?: string
}

export interface Reference {
  TITLE: string
  SNIPPET: string
  URL: string
}

export interface Evaluation {
  references: any
  CRITERION: string
  REASONING: string
  SATISFIED: 'yes' | 'no'
  REFERENCES: Reference[]
}

export type TabType = 'Create_table' | 'Reasearch' | 'Edit_table'

export type SchemaColumnType = {
  column_id: string
  key: string
  column_name: string
  data_type: string
  column_position: number
  default_visible: boolean
  source: string
  metadata: {
    sortable: boolean
    filterable: boolean
    icon: string
  }
}
