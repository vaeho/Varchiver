// Utility-process worker entry point
// E1-S1.0-T05: Worker scaffold for media/upload job execution
// This file runs inside an Electron utility process

import type { RpcRequest, RpcResponse, WorkerHealthResponse } from '../../shared/types'
import { createRpcResponse, createRpcError, RPC_ERRORS } from '../../shared/rpc-contract'

const startTime = Date.now()

// Handle incoming RPC messages from main process
process.parentPort?.on('message', (event) => {
  const request = event.data as RpcRequest
  handleRpcRequest(request)
    .then((response) => {
      process.parentPort?.postMessage(response)
    })
    .catch((err) => {
      const errorResponse = createRpcError(
        request.id,
        RPC_ERRORS.INTERNAL_ERROR,
        err instanceof Error ? err.message : 'Unknown error'
      )
      process.parentPort?.postMessage(errorResponse)
    })
})

async function handleRpcRequest(request: RpcRequest): Promise<RpcResponse> {
  switch (request.method) {
    case 'health.check':
      return handleHealthCheck(request.id)
    default:
      return createRpcError(
        request.id,
        RPC_ERRORS.METHOD_NOT_FOUND,
        `Method not found: ${request.method}`
      )
  }
}

function handleHealthCheck(requestId: string): RpcResponse<WorkerHealthResponse> {
  return createRpcResponse<'health.check'>(requestId, {
    status: 'idle',
    uptime: Date.now() - startTime,
    timestamp: Date.now(),
  })
}

// Signal ready
console.log('[Worker] Utility process started')
