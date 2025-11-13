import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'
import { EntityData, Message, Source, TabType } from '@/components/chat/chat.types'

type ColumnType = any

type ChatStore = {
  messages: Message[]
  input: string
  isStreaming: boolean
  setMessages: (messages: Message[]) => void
  setIsStreaming: (isStreaming: boolean) => void
  setInput: (input: string) => void
  setActiveListItemCount: (count: number) => void
  isSearching: 'idle' | 'web' | 'searching' | 'streaming'
  setIsSearching: (isWebSearching: 'idle' | 'web' | 'searching' | 'streaming') => void
  deleteRows: (rowsToDelete: string[]) => void
  activeListMessageId: string | null
  activeList: {
    title: string
    type: 'company' | 'investor' | 'transaction' | 'people'
    columns: ColumnType[]
    isLoading?: boolean
  }
  setActiveList: (
    title: string,
    type: 'company' | 'investor' | 'transaction' | 'people',
    columns: ColumnType[],
    isLoading?: boolean
  ) => void
  clearActiveList: () => void
  activeListData: any[]
  setActiveListData: (data: string[]) => void
  activeListItemCount: number
  openListPanel: (
    id: string,
    title: string,
    data: string[],
    itemCount: number,
    type: 'company' | 'investor' | 'transaction' | 'people',
    columns: ColumnType[],
    isLoading?: boolean
  ) => void
  closeListPanel: () => void
  streamListData: (data: string[]) => void
  listProfileData: any | null
  setListProfileData: (data: any) => void
  isListProfileOpen: boolean
  setIsListProfileOpen: (isListProfileOpen: boolean) => void
  isCompanyPopupOpen: boolean
  popupCompany: EntityData | null
  openListItemPopup: (company: EntityData) => void
  closeCompanyPopup: () => void
  isCopilotOpen: boolean
  setIsCopilotOpen: (isCopilotOpen: boolean) => void
  append: (args: {
    id?: string
    role: Message['role']
    content: string
    data?: any
    sources?: Source[]
    createdAt?: any
  }) => void
  updateMessage: (id: string, content: string, sources: Source[]) => void
  updateListData: (id: string, list: any, columns: any) => void
  clearMessages: () => void
  inlineCards: Message[]
  isReading: boolean
  setIsReading: (isReading: boolean) => void
  activeTab: TabType
  setActiveTab: (activeTab: TabType) => void
  sessionId: string | null
  setSessionId: (sessionId: string | null) => void
}

export const useChatStore = create<ChatStore>()((set, get) => ({
  messages: [],
  isSearching: 'idle',
  isStreaming: false,
  listProfileData: null,
  isCompanyPopupOpen: false,
  popupCompany: null,
  activeList: {
    title: '',
    type: 'company',
    columns: [],
    isLoading: false,
  },
  activeListData: [],
  activeListItemCount: 0,
  isCopilotOpen: true,
  isReading: false,
  activeTab: 'Create_table',
  sessionId: null,
  setSessionId: sessionId => set({ sessionId }),
  setActiveTab: activeTab => set({ activeTab }),
  setMessages: messages => set({ messages }),
  setActiveListItemCount: count => set({ activeListItemCount: count }),
  setIsReading: isReading => set({ isReading }),
  setIsCopilotOpen: isCopilotOpen => set({ isCopilotOpen }),
  openListItemPopup: company =>
    set({
      popupCompany: company,
      isCompanyPopupOpen: true,
    }),
  closeCompanyPopup: () =>
    set({
      isCompanyPopupOpen: false,
      popupCompany: null,
    }),
  setListProfileData: data => set({ listProfileData: data }),
  setActiveList: (title, type, columns, isLoading = false) =>
    set({ activeList: { title, type, columns, isLoading } }),
  clearActiveList: () =>
    set({
      activeList: { title: '', type: 'company', columns: [], isLoading: false },
      activeListData: [],
      activeListItemCount: 0,
      activeListMessageId: null,
    }),
  isListProfileOpen: false,
  setIsListProfileOpen: isListProfileOpen => set({ isListProfileOpen }),
  setActiveListData: data => set({ activeListData: data }),
  setIsStreaming: isStreaming => set({ isStreaming }),

  setIsSearching: isSearching => set({ isSearching }),
  input: '',
  setInput: input => set({ input }),

  append: ({ id = uuidv4(), role, content, data, createdAt = new Date() }) =>
    set(state => ({
      messages: [...state.messages, { id, role, content, createdAt, data }],
    })),
  updateMessage: (id, content, sources) =>
    set(state => ({
      messages: state.messages.map(message =>
        message.id === id ? { ...message, content, sources } : message
      ),
    })),
  updateListData: (id, list, columns) =>
    set(state => {
      const updatedMessages = state.messages.map(message =>
        message.id === id ? { ...message, data: { ...message.data, list, columns } } : message
      )
      if (state.activeListMessageId === id) {
        return {
          messages: updatedMessages,
          activeList: { ...state.activeList, columns: columns || [] },
          activeListData: list || [],
        }
      }

      return {
        messages: updatedMessages,
      }
    }),
  clearMessages: () => set({ messages: [] }),
  get inlineCards() {
    return get().messages.filter(message => message.role === 'inline_card')
  },
  activeListMessageId: null,
  openListPanel: (id, title, data, itemCount, type, columns, isLoading) => {
    set({
      activeListMessageId: id,
      activeList: { title, type, columns, isLoading },
      activeListData: data,
      activeListItemCount: itemCount,
      isCompanyPopupOpen: false,
    })
  },
  streamListData: data => set({ activeListData: data }),
  closeListPanel: () =>
    set({
      isCompanyPopupOpen: false,
      activeListData: [],
      activeList: { title: '', type: 'company', columns: [], isLoading: false },
      activeListItemCount: 0,
      activeListMessageId: null,
    }),
  deleteRows: rowsIdsToDelete =>
    set(state => {
      const idsToDelete = new Set(rowsIdsToDelete)
      const updatedActiveList = state.activeListData.filter(
        (row: any) => !idsToDelete.has(row?.item_id || row?.webset_item_id)
      )
      const updatedMessages = state.messages.map(message => {
        if (message.id === state.activeListMessageId) {
          const updatedInternalList = message.data.list.filter(
            (item: any) => !idsToDelete.has(item.item_id || item.ITEM_ID)
          )
          return { ...message, data: { ...message.data, list: updatedInternalList } }
        }
        return message
      })

      return {
        activeListData: updatedActiveList,
        messages: updatedMessages,
      }
    }),
}))
