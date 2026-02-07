// Typed RPC contract for main <-> worker communication
// The worker runs as an Electron utility process

import type { WorkerHealthResponse, MediaMetadata, RpcRequest, RpcResponse } from './types'

// Method name -> { params, result } mapping
export interface RpcMethods {
  'health.check': {
    params: void
    result: WorkerHealthResponse
  }
  'ffprobe.metadata': {
    params: { filePath: string }
    result: MediaMetadata
  }
}

export type RpcMethodName = keyof RpcMethods

// Type-safe request/response constructors
export function createRpcRequest<M extends RpcMethodName>(
  method: M,
  params: RpcMethods[M]['params']
): RpcRequest<RpcMethods[M]['params']> {
  return {
    id: `${method}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    method,
    params: params === undefined ? undefined : params,
  }
}

export function createRpcResponse<M extends RpcMethodName>(
  id: string,
  result: RpcMethods[M]['result']
): RpcResponse<RpcMethods[M]['result']> {
  return { id, result }
}

export function createRpcError(
  id: string,
  code: number,
  message: string,
  data?: unknown
): RpcResponse {
  return { id, error: { code, message, data } }
}

// Standard error codes
export const RPC_ERRORS = {
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
} as const
