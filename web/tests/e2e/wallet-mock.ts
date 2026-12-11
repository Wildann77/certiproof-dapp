import type { Page } from '@playwright/test'
import type { Address } from 'viem'

export interface MockWalletInitOptions {
  readonly rpcUrl: string
  readonly initialAccount: Address
  readonly initialChainId?: number
  readonly targetChainId?: number
  readonly walletName?: string
  readonly rejectNextTx?: boolean
  readonly rejectNextSwitchChain?: boolean
}

export interface E2EWalletController {
  setAccount: (address: Address) => void
  setChainId: (chainId: number) => void
  setRejectNextTx: (reject: boolean) => void
  setRejectNextSwitchChain: (reject: boolean) => void
}

declare global {
  interface Window {
    __e2eWallet?: E2EWalletController
  }
}

const WALLET_ICON_DATA_URI =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMCAwIDMyIDMyIj48cmVjdCB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHJ4PSI4IiBmaWxsPSIjMTQxNDEzIi8+PHBhdGggZD0iTTkgMTZoMTRNNiAxMGgyME05IDIyaDE0IiBzdHJva2U9IiNkOTc3NTciIHN0cm9rZS13aWR0aD0iMi41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4='

/**
 * Injects an EIP-6963 + EIP-1193 wallet provider into the page before app scripts run.
 * Session state is persisted in `sessionStorage` so multi-page `goto()` flows inside a test
 * preserve the active account, chain ID, and connection state like a real browser extension.
 */
export async function installEip6963Wallet(
  page: Page,
  options: MockWalletInitOptions,
): Promise<void> {
  await page.addInitScript(
    ({
      rpcUrl,
      initialAccount,
      initialChainId,
      targetChainId,
      walletName,
      rejectNextTx,
      rejectNextSwitchChain,
      icon,
    }) => {
      const STORAGE_KEY = '__certiproof_e2e_wallet_state__'

      interface PersistedState {
        account: string
        chainId: number
        connected: boolean
      }

      const loadState = (): PersistedState => {
        try {
          const raw = window.sessionStorage.getItem(STORAGE_KEY)
          if (raw) {
            return JSON.parse(raw) as PersistedState
          }
        } catch {
          // Ignore storage read errors in restricted contexts
        }
        return {
          account: initialAccount,
          chainId: initialChainId,
          connected: false,
        }
      }

      const saveState = (state: PersistedState) => {
        try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
        } catch {
          // Ignore storage write errors
        }
      }

      const state = loadState()
      let shouldRejectNextTx = rejectNextTx
      let shouldRejectNextSwitch = rejectNextSwitchChain

      const listeners = new Map<string, Set<(...args: unknown[]) => void>>()

      const emit = (eventName: string, ...args: unknown[]) => {
        const set = listeners.get(eventName)
        if (!set) return
        for (const handler of set) {
          handler(...args)
        }
      }

      const toChainHex = (chainId: number) => `0x${chainId.toString(16)}`

      const forwardRpc = async (method: string, params: unknown[] = []) => {
        const response = await fetch(rpcUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
        })
        const payload = (await response.json()) as {
          result?: unknown
          error?: { code?: number; message?: string; data?: unknown }
        }
        if (payload.error) {
          const rpcError = new Error(payload.error.message ?? `RPC error in ${method}`) as Error & {
            code?: number
            data?: unknown
          }
          rpcError.code = payload.error.code ?? -32603
          rpcError.data = payload.error.data
          throw rpcError
        }
        return payload.result
      }

      const createUserRejectedError = (message: string) => {
        const err = new Error(message) as Error & { code: number }
        err.code = 4001
        return err
      }

      const provider = {
        isMetaMask: true,
        on(eventName: string, listener: (...args: unknown[]) => void) {
          const set = listeners.get(eventName) ?? new Set()
          set.add(listener)
          listeners.set(eventName, set)
        },
        removeListener(eventName: string, listener: (...args: unknown[]) => void) {
          listeners.get(eventName)?.delete(listener)
        },
        async request({ method, params = [] }: { method: string; params?: unknown[] }) {
          switch (method) {
            case 'eth_requestAccounts':
              state.connected = true
              saveState(state)
              return [state.account]
            case 'eth_accounts':
              return state.connected ? [state.account] : []
            case 'eth_chainId':
              return toChainHex(state.chainId)
            case 'net_version':
              return String(state.chainId)
            case 'wallet_switchEthereumChain': {
              if (shouldRejectNextSwitch) {
                shouldRejectNextSwitch = false
                throw createUserRejectedError('User rejected chain switch.')
              }
              const first = (params[0] ?? {}) as { chainId?: string }
              const requestedId = first.chainId ? Number.parseInt(first.chainId, 16) : targetChainId
              state.chainId = requestedId
              saveState(state)
              emit('chainChanged', toChainHex(state.chainId))
              return null
            }
            case 'wallet_addEthereumChain':
              return null
            case 'wallet_revokePermissions':
              state.connected = false
              saveState(state)
              emit('accountsChanged', [])
              return null
            case 'eth_sendTransaction': {
              if (shouldRejectNextTx) {
                shouldRejectNextTx = false
                throw createUserRejectedError('User rejected the request.')
              }
              const rawTx = (params[0] ?? {}) as Record<string, unknown>
              return forwardRpc('eth_sendTransaction', [
                {
                  ...rawTx,
                  from: rawTx.from ?? state.account,
                },
              ])
            }
            default:
              return forwardRpc(method, params)
          }
        },
      }

      const info = {
        uuid: '8ecc7d45-0efa-413a-a7b8-b765c8f57a94',
        name: walletName,
        icon,
        rdns: 'io.certiproof.e2ewallet',
      }

      const announceProvider = () => {
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: Object.freeze({ info, provider }),
          }),
        )
      }

      window.addEventListener('eip6963:requestProvider', announceProvider)
      announceProvider()

      Object.defineProperty(window, '__e2eWallet', {
        configurable: true,
        value: {
          setAccount(nextAccount: Address) {
            state.account = nextAccount
            state.connected = true
            saveState(state)
            emit('accountsChanged', [nextAccount])
          },
          setChainId(nextChainId: number) {
            state.chainId = nextChainId
            saveState(state)
            emit('chainChanged', toChainHex(nextChainId))
          },
          setRejectNextTx(reject: boolean) {
            shouldRejectNextTx = reject
          },
          setRejectNextSwitchChain(reject: boolean) {
            shouldRejectNextSwitch = reject
          },
        },
      })
    },
    {
      rpcUrl: options.rpcUrl,
      initialAccount: options.initialAccount,
      initialChainId: options.initialChainId ?? 31337,
      targetChainId: options.targetChainId ?? 31337,
      walletName: options.walletName ?? 'CertiProof E2E Wallet',
      rejectNextTx: options.rejectNextTx ?? false,
      rejectNextSwitchChain: options.rejectNextSwitchChain ?? false,
      icon: WALLET_ICON_DATA_URI,
    },
  )
}

export async function switchMockWalletAccount(page: Page, address: Address): Promise<void> {
  await page.evaluate((nextAddress) => {
    window.__e2eWallet?.setAccount(nextAddress)
  }, address)
}

export async function setMockWalletRejectNextTx(page: Page, reject: boolean): Promise<void> {
  await page.evaluate((value) => {
    window.__e2eWallet?.setRejectNextTx(value)
  }, reject)
}
