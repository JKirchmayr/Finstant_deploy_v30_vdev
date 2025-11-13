import { useEffect, useState } from 'react'
import { useChatStore } from '@/store/chatStore'
import { useSessionListDetails, useSessionProfileDetails } from '@/queries/sessions'
import { normalizeListData, normalizeListType } from '@/utils/normalizeListData'
import { Message, Source } from '@/components/chat/chat.types'

export const useMessageInteractions = ({
  messages,
  sessionId,
  userId,
}: {
  messages: Message[]
  sessionId: string
  userId: string
}) => {
  const { openListPanel, setMessages, closeListPanel } = useChatStore()

  const [selectedListId, setSelectedListId] = useState('')
  const [loadingMessageId, setLoadingMessageId] = useState('')
  const [listCardId, setListCardId] = useState('')
  const [profileId, setProfileId] = useState('')
  const [type, setType] = useState<'company' | 'investor' | 'transaction' | 'people'>('company')
  const [title, setTitle] = useState('List')

  const {
    data: listDetails,
    isLoading: isListLoading,
    isFetched: isListFetched,
  } = useSessionListDetails(selectedListId, sessionId, userId, { enabled: !!selectedListId })

  useEffect(() => {
    if (isListLoading && loadingMessageId) {
      const msg = messages.find(m => (m as any).message_id === loadingMessageId)
      if (msg) msg.loading = true
    }

    if (isListFetched && listDetails && selectedListId) {
      const events = listDetails?.events || []
      const schemaColumns =
        events.find((event: any) => event.event === 'list_schema')?.data?.columns || []

      console.log(listDetails)
      // console.log({ schemaColumns })

      const profile = listDetails?.list_details

      const schemaEvent = events.find((event: { event: string }) => event.event === 'list_schema')
      const entityType = schemaEvent?.data?.entity_type || type

      const cellEvents = events.filter((e: { event: string }) => e.event === 'list_row_cells')

      const formattedList = cellEvents.map((cellEvent: { data: { row_id: any } }) => {
        const evalEvent = events.find(
          (e: { event: string; data: { row_id: any } }) =>
            e.event === 'list_row_evaluation' && e.data.row_id === cellEvent.data.row_id
        )
        const evaluation_data = evalEvent ? evalEvent.data.evaluation_data : {}

        return {
          ...cellEvent.data,
          evaluation_data: evaluation_data,
        }
      })

      const msg = messages.find(m => (m as any).message_id === loadingMessageId)
      if (msg && msg.data) {
        msg.data.profile = {
          title: profile?.list_title || msg.data.profile?.title || msg.data?.title || 'List',
          estimated_list_item_count: formattedList.length || 3,
          type: normalizeListType(entityType),
          columns: schemaColumns,
        }
        // console.log({ type: entityType }, { formatted: formattedList })

        msg.data.list = formattedList

        msg.id = loadingMessageId
        msg.loading = false
        setMessages([...messages])
      }
      if (msg) msg.loading = false
      openListPanel(
        listCardId,
        profile?.list_title || msg?.data?.profile?.title || title,
        formattedList,
        formattedList.length,
        normalizeListType(entityType),
        schemaColumns
      )

      setSelectedListId('')
      setLoadingMessageId('')
    }
  }, [
    isListLoading,
    isListFetched,
    listDetails,
    selectedListId,

    messages,
    setMessages,
    loadingMessageId,
    listCardId,
    openListPanel,
    title,
    type,
  ])

  const handleListCardClick = (
    id: string,
    cardData: any,
    type: 'company' | 'investor' | 'transaction' | 'people',
    list_id?: string,
    message_id?: string
  ) => {
    const title = cardData?.profile?.title || cardData?.title || 'List'
    const list = cardData?.list || []
    const itemCount =
      cardData?.profile?.estimated_list_item_count || cardData?.estimated_list_count || list.length

    console.log({ itemCount, id, list_id, message_id, cardData, listLength: list.length })

    setType(normalizeListType(type))
    setTitle(title)
    setListCardId(id)

    if (list.length === 0 && list_id) {
      setSelectedListId(list_id)
      setLoadingMessageId(message_id || id)
      return
    }

    openListPanel(
      id,
      title,
      list,
      itemCount,
      normalizeListType(type),
      cardData?.columns || cardData?.profile?.columns || [],
      false
    )
  }

  //  PROFILE FETCHING

  //   const {
  //     data: profileDetails,
  //     isLoading: isProfileLoading,
  //     isFetched: isProfileFetched,
  //   } = useSessionProfileDetails(profileId, sessionId, userId, { enabled: !!profileId })

  //   //   console.log(profileDetails)
  //   const handleProfileClick = (
  //     id?: string,
  //     profileId?: string,
  //     source?: Source[],
  //     messageId?: string
  //   ) => {
  //     if (!id && profileId) {
  //       setProfileId(profileId)
  //       setLoadingMessageId(messageId || '')
  //     } else {
  //       setMarkdownSources((source || []) as Source[])
  //     }
  //     closeListPanel()
  //     setIsCanvasOpen(true)
  //   }

  //   const profile = profileDetails?.profile_details || {}
  //   const profileSources = profile?.profile_sources
  //   const profileContent = profile?.profile_content || ''

  //   useEffect(() => {
  //     // if (isProfileLoading && loadingMessageId) {
  //     //   const msg = messages.find(m => (m as any).message_id === loadingMessageId)
  //     //   if (msg) {
  //     //     msg.loading = true
  //     //     setMessages([...messages])
  //     //   }
  //     // }

  //     if (profileId && isProfileFetched && profileContent) {
  //       setMarkdown(profileContent)

  //       const msg = messages.find(m => (m as any).message_id === loadingMessageId)
  //       if (msg) {
  //         msg.content = profileContent
  //         msg.id = loadingMessageId
  //         msg.sources = JSON.parse(profileSources) || []
  //         msg.loading = false
  //         setMessages([...messages])
  //       }

  //       setMarkdownSources(JSON.parse(profileSources) || [])
  //       setProfileId('')
  //       setLoadingMessageId('')
  //     }
  //   }, [
  //     profileId,
  //     isProfileFetched,
  //     isProfileLoading,
  //     profileContent,
  //     profileSources,
  //     loadingMessageId,
  //   ])

  return {
    handleListCardClick,
    isListLoading,
    selectedListId,
    loadingMessageId,
  }
}
