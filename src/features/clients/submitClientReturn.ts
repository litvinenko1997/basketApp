import { sendPortalRequest } from './sendPortalRequest'
import { ClientReturnRequest, ClientReturnSubmission } from '@/types/ClientReturnRequest'

export async function submitClientReturn(submission: ClientReturnSubmission) {
  const body = ClientReturnSubmission.parse(submission)
  return ClientReturnRequest.parse(await sendPortalRequest('/api/client-returns', body))
}
