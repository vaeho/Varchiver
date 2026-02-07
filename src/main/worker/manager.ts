// Worker lifecycle manager
// E1-S1.0-T05: Manages the utility-process worker
// E1-S1.0-T06: Typed RPC communication

import { utilityProcess, UtilityProcess } from 'electron'
import { join } from 'path'
import type { RpcResponse } from '../../shared/types'
import { createRpcRequest, type RpcMethodName, type RpcMethods } from '../../shared/rpc-contract'

let worker: UtilityProcess | null = null
const pendingRequests = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (reason: unknown) => void }
>()

export function startWorker(): void {
  if (worker) {
    console.log('[WorkerManager] Worker already running')
    return
  }

  // Worker is built as a separate entry alongside main by electron-vite
  const workerPath = join(__dirname, 'worker.js')
  console.log(`[WorkerManager] Starting utility process worker from: ${workerPath}`)

  worker = utilityProcess.fork(workerPath, [], {
    serviceName: 'varchiver-worker',
  })

  worker.on('message', (data: RpcResponse) => {
    const pending = pendingRequests.get(data.id)
    if (pending) {
      pendingRequests.delete(data.id)
      if (data.error) {
        pending.reject(new Error(data.error.message))
      } else {
        pending.resolve(data.result)
      }
    }
  })

  worker.on('exit', (code) => {
    console.log(`[WorkerManager] Worker exited with code ${code}`)
    worker = null
    // Reject all pending requests
    for (const [id, pending] of pendingRequests) {
      pending.reject(new Error('Worker process exited'))
      pendingRequests.delete(id)
    }
  })
}

export function stopWorker(): void {
  if (worker) {
    worker.kill()
    worker = null
    console.log('[WorkerManager] Worker stopped')
  }
}

export function isWorkerRunning(): boolean {
  return worker !== null
}

export async function callWorker<M extends RpcMethodName>(
  method: M,
  params: RpcMethods[M]['params']
): Promise<RpcMethods[M]['result']> {
  if (!worker) {
    throw new Error('Worker not running')
  }

  const request = createRpcRequest(method, params)

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingRequests.delete(request.id)
      reject(new Error(`RPC call ${method} timed out`))
    }, 30000)

    pendingRequests.set(request.id, {
      resolve: (value) => {
        clearTimeout(timeout)
        resolve(value as RpcMethods[M]['result'])
      },
      reject: (reason) => {
        clearTimeout(timeout)
        reject(reason)
      },
    })

    worker!.postMessage(request)
  })
}
