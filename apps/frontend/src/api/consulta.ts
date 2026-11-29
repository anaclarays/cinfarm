export type Consulta = {
  consulta_id: number
  responsavel_atendimento_id: number
  estabelecimento_id: number
  supervisor_cpf: string | null
}

export type CriarConsultaPayload = {
  estabelecimento_id: number
  responsavel_atendimento_id: number
  supervisor_cpf?: string | null
}

export type ApiFieldErrors = Record<string, unknown>

export class ConsultaApiError extends Error {
  status: number
  errors?: ApiFieldErrors

  constructor(message: string, status: number, errors?: ApiFieldErrors) {
    super(message)
    this.name = 'ConsultaApiError'
    this.status = status
    this.errors = errors
  }
}

export async function criarConsulta(
  payload: CriarConsultaPayload,
): Promise<Consulta> {
  const response = await fetch('/api/consulta/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const serverMessage =
      typeof data?.error === 'string'
        ? data.error
        : data?.errors
          ? 'Verifique os campos destacados e tente novamente.'
          : `Erro ao registrar consulta (HTTP ${response.status}).`

    const fieldErrors =
      data?.errors && typeof data.errors === 'object'
        ? (data.errors as ApiFieldErrors)
        : undefined

    throw new ConsultaApiError(serverMessage, response.status, fieldErrors)
  }

  return data as Consulta
}