import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Address,
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  type Hex,
  http,
} from 'viem'
import { anvil } from 'viem/chains'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))
const WEB_DIR = path.resolve(CURRENT_DIR, '../..')
const REPO_ROOT = path.resolve(WEB_DIR, '..')

export const E2E_ANVIL_PORT = 18545
export const E2E_WEB_PORT = 15173
export const E2E_RPC_URL = `http://127.0.0.1:${E2E_ANVIL_PORT}`
export const E2E_BASE_URL = `http://127.0.0.1:${E2E_WEB_PORT}`
export const E2E_STATE_FILE = path.join(tmpdir(), 'certiproof-e2e-runtime.json')

/** Deterministic Anvil unlocked default accounts (no private keys stored). */
export const E2E_ACCOUNTS = {
  owner: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' as Address,
  issuer: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address,
  secondIssuer: '0x90F79bf6EB2c4f870365E785982E1f101E93b906' as Address,
  guest: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' as Address,
} as const

export interface E2ERuntimeState {
  readonly rpcUrl: string
  readonly baseUrl: string
  readonly chainId: number
  readonly contractAddress: Address
  readonly deployBlock: string
  readonly initialSnapshotId: Hex
}

interface FoundryArtifact {
  readonly abi: readonly Record<string, unknown>[]
  readonly bytecode: {
    readonly object: Hex
  }
}

function readFoundryArtifact(relativePath: string): FoundryArtifact {
  const fullPath = path.join(REPO_ROOT, 'contracts', 'out', relativePath)
  if (!existsSync(fullPath)) {
    throw new Error(
      `Foundry artifact not found at ${fullPath}. Run "cd contracts && forge build" first.`,
    )
  }
  return JSON.parse(readFileSync(fullPath, 'utf8')) as FoundryArtifact
}

async function rpcRequest<T>(rpcUrl: string, method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  })
  if (!response.ok) {
    throw new Error(`RPC ${method} failed with HTTP ${response.status}`)
  }
  const payload = (await response.json()) as {
    result?: T
    error?: { message?: string; code?: number }
  }
  if (payload.error) {
    throw new Error(`RPC ${method} error: ${payload.error.message ?? 'unknown'}`)
  }
  return payload.result as T
}

async function waitForRpcReady(rpcUrl: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      await rpcRequest<string>(rpcUrl, 'eth_chainId')
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
  }
  throw new Error(`Timed out waiting for Anvil RPC at ${rpcUrl}`)
}

export async function waitForHttpReady(url: string, timeoutMs = 45_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        return
      }
    } catch {
      // Server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`)
}

export async function stopProcess(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.exitCode !== null) return
  proc.kill('SIGTERM')
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (proc.exitCode === null) {
        proc.kill('SIGKILL')
      }
      resolve()
    }, 3_000)
    proc.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

async function deployCertificateRegistryProxy(rpcUrl: string): Promise<{
  readonly contractAddress: Address
  readonly deployBlock: bigint
}> {
  const registryArtifact = readFoundryArtifact('CertificateRegistry.sol/CertificateRegistry.json')
  const proxyArtifact = readFoundryArtifact('ERC1967Proxy.sol/ERC1967Proxy.json')

  const publicClient = createPublicClient({
    chain: anvil,
    transport: http(rpcUrl),
  })

  const walletClient = createWalletClient({
    account: E2E_ACCOUNTS.owner,
    chain: anvil,
    transport: http(rpcUrl),
  })

  const implHash = await walletClient.deployContract({
    abi: registryArtifact.abi,
    bytecode: registryArtifact.bytecode.object,
  })
  const implReceipt = await publicClient.waitForTransactionReceipt({ hash: implHash })
  if (!implReceipt.contractAddress) {
    throw new Error('Failed to deploy CertificateRegistry implementation on Anvil')
  }

  const initCalldata = encodeFunctionData({
    abi: registryArtifact.abi,
    functionName: 'initialize',
    args: [E2E_ACCOUNTS.owner],
  })

  const proxyHash = await walletClient.deployContract({
    abi: proxyArtifact.abi,
    bytecode: proxyArtifact.bytecode.object,
    args: [implReceipt.contractAddress, initCalldata],
  })
  const proxyReceipt = await publicClient.waitForTransactionReceipt({ hash: proxyHash })
  if (!proxyReceipt.contractAddress) {
    throw new Error('Failed to deploy ERC1967Proxy on Anvil')
  }

  const deployedOwner = (await publicClient.readContract({
    address: proxyReceipt.contractAddress,
    abi: registryArtifact.abi,
    functionName: 'owner',
  })) as Address

  if (deployedOwner.toLowerCase() !== E2E_ACCOUNTS.owner.toLowerCase()) {
    throw new Error(`Proxy owner mismatch: expected ${E2E_ACCOUNTS.owner}, got ${deployedOwner}`)
  }

  return {
    contractAddress: proxyReceipt.contractAddress,
    deployBlock: proxyReceipt.blockNumber,
  }
}

export function readE2ERuntimeState(): E2ERuntimeState {
  if (!existsSync(E2E_STATE_FILE)) {
    throw new Error(`E2E runtime state file missing at ${E2E_STATE_FILE}`)
  }
  return JSON.parse(readFileSync(E2E_STATE_FILE, 'utf8')) as E2ERuntimeState
}

/** Reverts Anvil back to a snapshot and immediately takes a fresh snapshot for the next run. */
export async function resetAnvilToSnapshot(rpcUrl: string, snapshotId: Hex): Promise<Hex> {
  const reverted = await rpcRequest<boolean>(rpcUrl, 'evm_revert', [snapshotId])
  if (!reverted) {
    throw new Error(`Failed to revert Anvil snapshot ${snapshotId}`)
  }
  return rpcRequest<Hex>(rpcUrl, 'evm_snapshot')
}

/** Resets Anvil to the persisted initial snapshot and stores the refreshed snapshot ID. */
export async function resetE2ESnapshotState(): Promise<E2ERuntimeState> {
  const state = readE2ERuntimeState()
  const nextSnapshotId = await resetAnvilToSnapshot(state.rpcUrl, state.initialSnapshotId)
  const updated: E2ERuntimeState = { ...state, initialSnapshotId: nextSnapshotId }
  writeFileSync(E2E_STATE_FILE, JSON.stringify(updated, null, 2), 'utf8')
  return updated
}

/** Advances Anvil block timestamp past a target Unix timestamp (seconds) and mines one block. */
export async function advanceAnvilTime(
  rpcUrl: string,
  targetTimestampSeconds: number,
): Promise<void> {
  await rpcRequest(rpcUrl, 'evm_setNextBlockTimestamp', [targetTimestampSeconds])
  await rpcRequest(rpcUrl, 'evm_mine')
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  let anvilProcess: ChildProcess | null = null
  let viteProcess: ChildProcess | null = null

  try {
    anvilProcess = spawn(
      'anvil',
      ['--host', '127.0.0.1', '--port', String(E2E_ANVIL_PORT), '--silent'],
      {
        stdio: 'pipe',
      },
    )
    await waitForRpcReady(E2E_RPC_URL)

    const { contractAddress, deployBlock } = await deployCertificateRegistryProxy(E2E_RPC_URL)
    const initialSnapshotId = await rpcRequest<Hex>(E2E_RPC_URL, 'evm_snapshot')

    const state: E2ERuntimeState = {
      rpcUrl: E2E_RPC_URL,
      baseUrl: E2E_BASE_URL,
      chainId: anvil.id,
      contractAddress,
      deployBlock: deployBlock.toString(),
      initialSnapshotId,
    }
    writeFileSync(E2E_STATE_FILE, JSON.stringify(state, null, 2), 'utf8')

    viteProcess = spawn(
      'bunx',
      [
        'vite',
        'dev',
        '--bypass-lock',
        '--host',
        '127.0.0.1',
        '--port',
        String(E2E_WEB_PORT),
        '--strictPort',
      ],
      {
        cwd: WEB_DIR,
        stdio: 'pipe',
        env: {
          ...process.env,
          VITE_CHAIN_ID: String(anvil.id),
          VITE_RPC_URL: E2E_RPC_URL,
          VITE_CONTRACT_ADDRESS: contractAddress,
          VITE_DEPLOY_BLOCK: deployBlock.toString(),
          VITE_EXPLORER_URL: '',
          VITE_LOG_CHUNK_SIZE: '',
        },
      },
    )

    await waitForHttpReady(`${E2E_BASE_URL}/verify`)

    return async () => {
      await stopProcess(viteProcess)
      await stopProcess(anvilProcess)
      rmSync(E2E_STATE_FILE, { force: true })
    }
  } catch (error) {
    await stopProcess(viteProcess)
    await stopProcess(anvilProcess)
    rmSync(E2E_STATE_FILE, { force: true })
    throw error
  }
}
