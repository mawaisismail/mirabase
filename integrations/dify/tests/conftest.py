"""Select the test event loop before the Dify SDK imports gevent."""

import os
import sys

if sys.platform == "win32":
    # With libuv, shutdown of the loopback ThreadingHTTPServer can stall between tests.
    os.environ.setdefault("GEVENT_LOOP", "libev-cext")
