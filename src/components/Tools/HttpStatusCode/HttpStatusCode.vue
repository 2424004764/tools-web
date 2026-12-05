<script setup lang="ts">
import { computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = computed(() => ({
  title: isEn.value ? 'HTTP Status Codes' : 'HTTP状态码',
}))
// ascii: https://ascii.co.uk/table
const tableDataControlOne = computed(() => [
  { code: '100 Continue', desc: isEn.value ? 'The requester should continue with the request. The server returns this code to indicate that it has received the first part of the request and is waiting for the rest.' : '请求者应当继续提出请求。 服务器返回此代码表示已收到请求的第一部分，正在等待其余部分' },
  { code: '101 Switching Protocols', desc: isEn.value ? 'The requester has asked the server to switch protocols, and the server has acknowledged and is ready to switch.' : '请求者已要求服务器切换协议，服务器已确认并准备切换' },
  { code: '102 Processing', desc: isEn.value ? 'WebDAV (RFC 2518) extension status code indicating that the server has received and is processing the request, but no response is available yet.' : '由WebDAV（RFC 2518）扩展的状态码，代表处理将被继续执行。' },
])

const tableDataControlTwo = computed(() => [
  { code: '200 OK', desc: isEn.value ? 'The server successfully processed the request. Typically, this means the server provided the requested webpage.' : '服务器已成功处理了请求。 通常，这表示服务器提供了请求的网页' },
  { code: '201 Created', desc: isEn.value ? 'The request succeeded and the server created a new resource.' : '请求成功并且服务器创建了新的资源' },
  { code: '202 Accepted', desc: isEn.value ? 'The server has accepted the request, but has not yet processed it.' : '服务器已接受请求，但尚未处理' },
  { code: '203 Non-Authoritative Information', desc: isEn.value ? 'The server successfully processed the request, but is returning information that may be from another source.' : '服务器已成功处理了请求，但返回的信息可能来自另一来源' },
  { code: '204 No Content', desc: isEn.value ? 'The server successfully processed the request, but is not returning any content.' : '服务器成功处理了请求，但没有返回任何内容' },
  { code: '205 Reset Content', desc: isEn.value ? 'The server successfully processed the request and returned no content. Unlike 204, this response requires the requester to reset the document view (e.g., clearing a form for new input).' : '服务器成功处理了请求，且没有返回任何内容。但是与204响应不同，返回此状态码的响应要求请求者重置文档视图。该响应主要是被用于接受用户输入后，立即重置表单，以便用户能够轻松地开始另一次输入' },
  { code: '206 Partial Content', desc: isEn.value ? 'The server successfully processed a partial GET request.' : '服务器成功处理了部分 GET 请求' },
  { code: '207 Multi-Status', desc: isEn.value ? 'WebDAV (RFC 2518) extension status code indicating the message body is an XML message containing multiple independent response codes depending on the number of sub-requests.' : '由WebDAV(RFC 2518)扩展的状态码，代表之后的消息体将是一个XML消息，并且可能依照之前子请求数量的不同，包含一系列独立的响应代码' },
  { code: '208 Already Reported', desc: isEn.value ? 'The members of a DAV binding have already been enumerated in a preceding part of the response and are not being included again.' : '一个DAV的绑定成员被前一个请求枚举，并且没有被再一次包括' },
  { code: '226 IM Used', desc: isEn.value ? 'The server has fulfilled a request for the resource, and the response is a representation of the result of one or more instance-manipulations applied to the current instance.' : '服务器已经满足了请求所要的资源，并且响应是一个或者多个实例操作应用于当前实例的结果' },
])

const tableDataControlThree = computed(() => [
  { code: '300 Multiple Choices', desc: isEn.value ? 'The server has multiple actions it can take for the request. The server may select an action based on the user agent, or provide a list of options for the requester to choose from.' : '针对请求，服务器可执行多种操作。 服务器可根据请求者 (user agent) 选择一项操作，或提供操作列表供请求者选择。' },
  { code: '301 Moved Permanently', desc: isEn.value ? 'The requested webpage has permanently moved to a new location. When returning this response (for GET or HEAD), the server automatically redirects the requester to the new location.' : '请求的网页已永久移动到新位置。 服务器返回此响应（对 GET 或 HEAD 请求的响应）时，会自动将请求者转到新位置。' },
  { code: '302 Move Temporarily', desc: isEn.value ? 'The server is currently responding from a webpage at a different location, but the requester should continue to use the original location for future requests.' : '服务器目前从不同位置的网页响应请求，但请求者应继续使用原有位置来进行以后的请求' },
  { code: '303 See Other', desc: isEn.value ? 'The server returns this code when the requester should use a separate GET request to a different location to retrieve the response.' : '请求者应当对不同的位置使用单独的 GET 请求来检索响应时，服务器返回此代码。' },
  { code: '304 Not Modified', desc: isEn.value ? 'The requested webpage has not been modified since the last request. When the server returns this response, it does not return the webpage content.' : '自从上次请求后，请求的网页未修改过。 服务器返回此响应时，不会返回网页内容。' },
  { code: '305 Use Proxy', desc: isEn.value ? 'The requester can only access the requested webpage using a proxy. Returning this response also indicates that the requester should use a proxy.' : '请求者只能使用代理访问请求的网页。 如果服务器返回此响应，还表示请求者应使用代理' },
  { code: '306 Switch Proxy', desc: isEn.value ? 'In the latest specification, the 306 status code is no longer used.' : '在最新版的规范中，306状态码已经不再被使用' },
  { code: '307 Temporary Redirect', desc: isEn.value ? 'The server is currently responding from a webpage at a different location, but the requester should continue to use the original location for future requests.' : '服务器目前从不同位置的网页响应请求，但请求者应继续使用原有位置来进行以后的请求。' },
  { code: '308 Permanent Redirect', desc: isEn.value ? 'This request and all future requests should be resent to another URI. 307 and 308 behave like 302 and 301, except they do not allow changing the HTTP method.' : '这个请求和以后的请求都应该被另一个URI地址重新发送。307、308和302、301有相同的表现，但是不允许HTTP方法改变。例如，请求表单到一个永久转移的资源将会继续顺利地执行。' },
])

const tableDataControlFour = computed(() => [
  { code: '400 Bad Request', desc: isEn.value ? 'The server could not understand the syntax of the request.' : '服务器不理解请求的语法' },
  { code: '401 Unauthorized', desc: isEn.value ? 'The request requires authentication. The server may return this response for webpages that require login.' : '请求要求身份验证。 对于需要登录的网页，服务器可能返回此响应' },
  { code: '402 Payment Required', desc: isEn.value ? 'This status code is reserved for future use.' : '该状态码是为了将来可能的需求而预留的' },
  { code: '403 Forbidden', desc: isEn.value ? 'The request was valid, but the server refuses to act. The user may lack necessary permissions for the resource.' : '请求有效，但服务器拒绝操作。用户可能没有资源的必要权限。' },
  { code: '404 Not Found', desc: isEn.value ? 'The server could not find the requested webpage.' : '服务器找不到请求的网页' },
  { code: '405 Method Not Allowed', desc: isEn.value ? 'The method specified in the request is disabled.' : '禁用请求中指定的方法' },
  { code: '406 Not Acceptable', desc: isEn.value ? 'The requested webpage cannot be served with the content characteristics specified in the request.' : '无法使用请求的内容特性响应请求的网页' },
  { code: '407 Proxy Authentication Required', desc: isEn.value ? 'Similar to 401 (Unauthorized), but indicates that the requester must authenticate with a proxy.' : '此状态代码与 401（未授权）类似，但指定请求者应当授权使用代理' },
  { code: '408 Request Timeout', desc: isEn.value ? 'The server timed out waiting for the request.' : '服务器等候请求时发生超时' },
  { code: '409 Conflict', desc: isEn.value ? 'A conflict occurred while the server was completing the request. The server must include information about the conflict in the response.' : '服务器在完成请求时发生冲突。 服务器必须在响应中包含有关冲突的信息' },
  { code: '410 Gone', desc: isEn.value ? 'The server returns this response if the requested resource has been permanently deleted.' : '如果请求的资源已永久删除，服务器就会返回此响应' },
  { code: '411 Length Required', desc: isEn.value ? 'The server refuses to accept a request without a valid Content-Length header field.' : '服务器不接受不含有效内容长度标头字段的请求' },
  { code: '412 Precondition Failed', desc: isEn.value ? 'The server did not meet one of the preconditions set by the requester in the request.' : '服务器未满足请求者在请求中设置的其中一个前提条件' },
  { code: '413 Request Entity Too Large', desc: isEn.value ? 'The server cannot process the request because the request entity is larger than the server can handle.' : '服务器无法处理请求，因为请求实体过大，超出服务器的处理能力' },
  { code: '414 Request-URI Too Long', desc: isEn.value ? 'The requested URI (usually a URL) is too long for the server to process.' : '请求的 URI（通常为网址）过长，服务器无法处理' },
  { code: '415 Unsupported Media Type', desc: isEn.value ? 'The request format is not supported by the requested page.' : '请求的格式不受请求页面的支持' },
  { code: '416 Requested Range Not Satisfiable', desc: isEn.value ? 'The server returns this status code if the page cannot provide the requested range.' : '如果页面无法提供请求的范围，则服务器会返回此状态代码' },
  { code: '417 Expectation Failed', desc: isEn.value ? 'The server could not meet the requirements of the Expect request-header field.' : '服务器未满足”期望“请求标头字段的要求' },
  { code: "418 I'm a teapot", desc: isEn.value ? 'Defined in 1998 as an IETF April Fools joke in RFC 2324 (Hyper Text Coffee Pot Control Protocol), not implemented by real HTTP servers. The RFC specifies it should be returned by teapots requested to brew coffee.' : '这个代码是在1998年作为传统的IETF April Fools‘ jokes被定义的在RFC2324，超文本咖啡罐控制协议，但是并没有被实际的HTTP服务器实现。RFC指定了这个代码应该是由茶罐返回给速溶咖啡' },
  { code: '421 Misdirected Request', desc: isEn.value ? 'The request was directed at a server that is not able to produce a response (e.g., due to connection reuse).' : '请求被指向到无法生成响应的服务器（比如由于连接重复使用）' },
  { code: '422 Unprocessable Entity', desc: isEn.value ? 'The request was well-formed but could not be followed due to semantic errors (RFC 4918 WebDAV).' : '请求格式正确，但是由于含有语义错误，无法响应。（RFC 4918 WebDAV）' },
  { code: '423 Locked', desc: isEn.value ? 'The resource that is being accessed is locked.' : '当前资源被锁定' },
  { code: '424 Failed Dependency', desc: isEn.value ? 'The request failed due to failure of a previous request (e.g., PROPPATCH).' : '由于之前的某个请求发生的错误，导致当前请求失败，例如 PROPPATCH' },
  { code: '425 Too Early', desc: isEn.value ? 'Indicates that the server is unwilling to risk processing a request that might be replayed, causing a potential replay attack.' : '状态码 425 Too Early 代表服务器不愿意冒风险来处理该请求，原因是处理该请求可能会被“重放”，从而造成潜在的重放攻击。' },
  { code: '426 Upgrade Required', desc: isEn.value ? 'The client should switch to a different protocol such as TLS/1.0.' : '客户端应当切换到TLS/1.0' },
  { code: '429 Too Many Requests', desc: isEn.value ? 'The user has sent too many requests in a given amount of time.' : '用户在给定的时间内发送了太多请求' },
  { code: '431 Request Header Fields Too Large', desc: isEn.value ? 'The server is unwilling to process the request because either an individual header field or all header fields collectively are too large.' : '服务器不愿意处理请求，因为单个报头字段或所有报头字段都太大了。' },
  { code: '449 Retry With', desc: isEn.value ? 'Microsoft extension indicating the request should be retried after performing the appropriate action.' : '由微软扩展，代表请求应当在执行完适当的操作后进行重试。' },
  { code: '451 Unavailable For Legal Reasons', desc: isEn.value ? 'The requested resource is unavailable for legal reasons.' : '该请求因法律原因不可用' },
])

const tableDataControlFive = computed(() => [
  { code: '500 Internal Server Error', desc: isEn.value ? 'The server encountered an error and could not complete the request; typically caused by an error in the server-side source code.' : '服务器遇到错误，无法完成请求；一般来说，这个问题都会在服务器端的源代码出现错误时出现。' },
  { code: '501 Not Implemented', desc: isEn.value ? 'The server does not support the functionality required to fulfill the request, or does not recognize the request method.' : '服务器不支持当前请求所需要的某个功能。当服务器无法识别请求的方法，并且无法支持其对任何资源的请求。' },
  { code: '502 Bad Gateway', desc: isEn.value ? 'The server, while acting as a gateway or proxy, received an invalid response from the upstream server.' : '作为网关或者代理工作的服务器尝试执行请求时，从上游服务器接收到无效的响应' },
  { code: '503 Service Unavailable', desc: isEn.value ? 'The server is currently unavailable (due to overload or maintenance). Generally, this is a temporary state.' : '服务器目前无法使用（由于超载或停机维护）。 通常，这只是暂时状态' },
  { code: '504 Gateway Timeout', desc: isEn.value ? 'The server was acting as a gateway or proxy and did not receive a timely response from the upstream server.' : '服务器作为网关或代理，但是没有及时从上游服务器收到请求' },
  { code: '505 HTTP Version Not Supported', desc: isEn.value ? 'The server does not support the HTTP protocol version used in the request.' : '服务器不支持请求中所用的 HTTP 协议版本' },
  { code: '506 Variant Also Negotiates', desc: isEn.value ? 'Transparent Content Negotiation (RFC 2295) extension indicating an internal configuration error where the chosen variant resource is configured to engage in content negotiation itself.' : '由《透明内容协商协议》（RFC 2295）扩展，代表服务器存在内部配置错误：被请求的协商变元资源被配置为在透明内容协商中使用自己，因此在一个协商处理中不是一个合适的重点' },
  { code: '507 Insufficient Storage', desc: isEn.value ? 'The server is unable to store the representation needed to complete the request. This condition is considered temporary.' : '服务器无法存储完成请求所必须的内容。这个状况被认为是临时的' },
  { code: '509 Bandwidth Limit Exceeded', desc: isEn.value ? 'The server has exceeded the bandwidth limit. This is not an official status code, though widely used.' : '服务器达到带宽限制。这不是一个官方的状态码，但是仍被广泛使用。' },
  { code: '510 Not Extended', desc: isEn.value ? 'Further extensions to the request are required for the server to fulfill it.' : '获取资源所需要的策略并没有被满足' },
  { code: '511 Network Authentication Required', desc: isEn.value ? 'The client needs to authenticate to gain network access.' : '客户端需要进行身份验证才能获得网络访问权限。' },
])

//copy
// const copyRes = async (resStr: string) => {
//   copy(resStr)
// }
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <el-table :data="tableDataControlOne" class="w-full mb-3">
        <el-table-column :label="isEn ? '1xx Informational: Provisional response requiring the requester to continue' : '1xx 信息，表示临时响应并需要请求者继续执行操作'" align="center">
          <el-table-column prop="code" :label="isEn ? 'Status Code' : '状态码'" width="270" />
          <el-table-column prop="desc" :label="isEn ? 'Description' : '含义解释'" />
        </el-table-column>
      </el-table>

      <el-table :data="tableDataControlTwo" class="w-full mb-3">
        <el-table-column :label="isEn ? '2xx Success: The action was successfully received and processed' : '2xx 成功，操作被成功接收并处理'" align="center">
          <el-table-column prop="code" :label="isEn ? 'Status Code' : '状态码'" width="270" />
          <el-table-column prop="desc" :label="isEn ? 'Description' : '含义解释'"/>
        </el-table-column>
      </el-table>

      <el-table :data="tableDataControlThree" class="w-full mb-3">
        <el-table-column :label="isEn ? '3xx Redirection: Further action is needed to complete the request' : '3xx 表示要完成请求，需要进一步操作。 通常，这些状态代码用来重定向'" align="center">
          <el-table-column prop="code" :label="isEn ? 'Status Code' : '状态码'" width="270" />
          <el-table-column prop="desc" :label="isEn ? 'Description' : '含义解释'"/>
        </el-table-column>
      </el-table>

      <el-table :data="tableDataControlFour" class="w-full mb-3">
        <el-table-column :label="isEn ? '4xx Client Error: The request contains bad syntax or cannot be fulfilled' : '4xx 客户端错误，请求包含语法错误或无法完成请求'" align="center">
          <el-table-column prop="code" :label="isEn ? 'Status Code' : '状态码'" width="270" />
          <el-table-column prop="desc" :label="isEn ? 'Description' : '含义解释'"/>
        </el-table-column>
      </el-table>

      <el-table :data="tableDataControlFive" class="w-full mb-3">
        <el-table-column :label="isEn ? '5xx Server Error: The server encountered an internal error while processing the request' : '5xx 这些状态代码表示服务器在尝试处理请求时发生内部错误。 这些错误可能是服务器本身的错误，而不是请求出错'" align="center">
          <el-table-column prop="code" :label="isEn ? 'Status Code' : '状态码'" width="270" />
          <el-table-column prop="desc" :label="isEn ? 'Description' : '含义解释'"/>
        </el-table-column>
      </el-table>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'Comprehensive reference of HTTP status codes, names, and descriptions' : '超全面http状态对应的名称和含义解释' }}
      </el-text> 
    </ToolDetail>
  </div>
</template>

<style scoped>

</style>