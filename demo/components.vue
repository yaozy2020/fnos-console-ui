<script setup lang="ts">
/**
 * 组件预览页：逐个展示共享层组件的行为与外观。
 * 全部使用中性占位调色板，与真实消费方主题无关。
 */
import { ref } from 'vue'
import {
  MxBadge,
  MxButton,
  MxCard,
  MxConfirmDialog,
  MxDialog,
  MxEmpty,
  MxField,
  MxInfoRow,
  MxInput,
  MxLogList,
  MxNav,
  MxNotice,
  MxSectionLabel,
  MxSelect,
  MxSpinner,
  MxStatusHead,
  MxSwitch,
  MxToasts,
  MxToolbar,
  useToast,
} from '../src/index.ts'
import type { MxLogLine, MxNavItem } from '../src/index.ts'

const { push } = useToast()

const switchOn = ref(true)
const autostart = ref(false)
const port = ref('8080')
const level = ref('info')
const confirmOpen = ref(false)
const dialogOpen = ref(false)
const keyword = ref('kernel')

const logLines: MxLogLine[] = [
  { time: '09:00:01', text: 'supervisor started', level: 'info' },
  { time: '09:00:02', text: 'kernel ready', level: 'success' },
  { time: '09:12:40', text: 'slow upstream response', level: 'warn' },
  { time: '09:30:11', text: 'kernel mirror handshake failed', level: 'error' },
]

const navItems: MxNavItem[] = [
  { id: 'overview', label: '概览', shortLabel: '概览', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { id: 'logs', label: '日志', shortLabel: '日志', icon: 'M4 3h16v18H4zM8 8h8M8 12h8' },
]

function showToast() {
  push({ message: '操作已完成', tone: 'success' })
}
</script>

<template>
  <div class="demo">
    <header class="demo__head">
      <h1>fnos-console-ui</h1>
      <p>共享组件预览。颜色为中性占位调色板，与消费方主题无关。</p>
      <div class="demo__actions">
        <MxButton variant="secondary" size="sm" @click="showToast">提示条</MxButton>
        <MxButton variant="secondary" size="sm" @click="dialogOpen = true">对话框</MxButton>
        <MxButton variant="secondary" size="sm" @click="confirmOpen = true">确认弹窗</MxButton>
      </div>
    </header>

    <MxToolbar title="概览" desc="工具条：标题、说明与操作区">
      <template #actions>
        <MxButton size="sm" variant="secondary">刷新</MxButton>
        <MxButton size="sm">主要操作</MxButton>
      </template>
    </MxToolbar>

    <MxCard title="状态与徽标">
      <MxStatusHead state="running" label="运行中" desc="共享层只提供结构与几何 token，颜色来自消费方主题。" />
      <div class="demo__row">
        <MxBadge tone="success"><template #dot />运行中</MxBadge>
        <MxBadge tone="warning">等待中</MxBadge>
        <MxBadge tone="danger">已停止</MxBadge>
        <MxBadge tone="primary">已就绪</MxBadge>
        <MxBadge>默认</MxBadge>
      </div>
    </MxCard>

    <MxCard title="按钮">
      <div class="demo__row">
        <MxButton>主要</MxButton>
        <MxButton variant="secondary">次要</MxButton>
        <MxButton variant="ghost">幽灵</MxButton>
        <MxButton variant="danger">危险</MxButton>
        <MxButton variant="danger-ghost">危险幽灵</MxButton>
      </div>
      <div class="demo__row">
        <MxButton size="xs">xs</MxButton>
        <MxButton size="sm">sm</MxButton>
        <MxButton size="md">md</MxButton>
        <MxButton size="lg">lg</MxButton>
        <MxButton square aria-label="图标按钮">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/></svg>
        </MxButton>
        <MxButton loading>载入中</MxButton>
      </div>
    </MxCard>

    <MxCard title="提示条">
      <MxNotice tone="info">信息提示：说明当前操作的影响范围。</MxNotice>
      <MxNotice tone="warning" size="sm">警告提示：操作会中断正在执行的任务。</MxNotice>
      <MxNotice tone="danger">危险提示：此操作不可撤销，请先保存工作。</MxNotice>
    </MxCard>

    <MxCard title="设置分组">
      <MxSectionLabel label="服务" />
      <MxInfoRow label="内核版本" value="2.3.1" />
      <MxInfoRow label="运行时间" value="02:07:00" />
      <MxInfoRow label="下载源" value="PyPI 官方源" />
      <MxSectionLabel label="开关" />
      <label class="demo__switch"><span>开机自启</span><MxSwitch v-model="autostart" aria-label="开机自启" /></label>
      <label class="demo__switch"><span>跟随应用启动</span><MxSwitch v-model="switchOn" aria-label="跟随应用启动" /></label>
    </MxCard>

    <MxCard title="表单">
      <MxField label="端口" hint="留空则自动分配">
        <template #default="{ id, describedBy }">
          <MxInput v-model="port" :id="id" :described-by="describedBy" inputmode="numeric" />
        </template>
      </MxField>
      <MxField label="日志级别" error="当前环境不支持该级别">
        <template #default="{ id, describedBy }">
          <MxSelect v-model="level" :id="id" :described-by="describedBy">
            <option value="info">信息</option>
            <option value="warn">警告</option>
          </MxSelect>
        </template>
      </MxField>
    </MxCard>

    <MxCard title="空状态">
      <MxEmpty title="暂无版本" desc="点击检查更新以获取可安装的版本列表。" />
    </MxCard>

    <MxCard title="日志">
      <div class="demo__row">
        <MxInput v-model="keyword" placeholder="关键字" />
        <MxButton size="sm" variant="secondary">导出</MxButton>
      </div>
      <MxLogList :lines="logLines" :keyword="keyword" />
    </MxCard>

    <MxCard title="导航">
      <MxNav :items="navItems" active="overview" />
    </MxCard>

    <MxDialog v-model:open="dialogOpen" title="关于本预览" desc="所有数据都是占位内容。">
      <p>对话框负责焦点陷阱、Esc、背景点击与滚动锁定。</p>
    </MxDialog>

    <MxConfirmDialog
      v-model:open="confirmOpen"
      title="确认停止服务？"
      desc="停止服务会中断正在运行的任务，请先保存工作。"
      confirm-label="停止"
      tone="danger"
      @confirm="confirmOpen = false"
    />

    <MxToasts />
  </div>
</template>

<style scoped>
.demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 760px;
  margin: 0 auto;
  padding: 24px 16px 64px;
}
.demo__head h1 {
  font-size: 24px;
  font-weight: 700;
}
.demo__head p {
  color: var(--text-sub);
  font-size: 14px;
  margin-top: 4px;
}
.demo__actions,
.demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.demo__switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 48px;
  padding: 6px 0;
  border-top: 1px solid var(--hairline);
  font-weight: 500;
}
</style>
