import net from 'node:net'
import nodeObj from 'share/preload/node'

// The shared createServer listens on every network interface. Screen mirroring
// only needs connections from this PC, so listen on loopback.
const createServer: typeof nodeObj.createServer = (listener) => {
  const server = net.createServer((socket) => {
    listener({
      on(event: string, listener: (...args: any[]) => void) {
        socket.on(event, listener)
      },
      write(buffer: Uint8Array | string, cb?: (err?: Error | null) => void) {
        return socket.write(buffer, cb)
      },
    } as any)
  })

  return {
    listen(port: number) {
      server.listen(port, '127.0.0.1')
    },
    close() {
      server.close()
    },
  } as any
}

export default { ...nodeObj, createServer }
