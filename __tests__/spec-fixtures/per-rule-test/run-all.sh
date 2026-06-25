#!/bin/bash
# 批量跑所有规则测试
# 输出到 results/<rule>.log
# 用法：RULE_FILTER=CP ./run-all.sh  或  LANG=py ./run-all.sh

# 进入脚本所在目录（per-rule-test/），无论从哪里调用都能找到 test-rule.mjs + fixtures
cd "$(dirname "$0")"

# (rule, queries...)
declare -a tests=(
  "N.1-namespace|UserService|findById"
  "N.2-ambiguous-name|delete"
  "N.3-short-id|processUserRegistration|validate|calculate|process"
  "N.4-style-mix|Pending|Confirmed|Cancelled"
  "N.5-param-name|apply|applyDiscount|discountCode"
  "N.6-re-export|UserService|findById"
  "M.1-path-namespace|getUserById|createOrder|chargeCard"
  "M.2-cross-lang-name|Request|Response"
  "M.3-barrel-export|UserService|OrderService|PaymentService"
  "M.4-circular-import|ClassA|ClassB"
  "M.5-private-internal|publicFunc|privateHelper"
  "M.6-three-layer|Order|OrderRepository"
  "M.7-core-types|User|UserId|Order"
  "F.1-func-body|processOrder|validate|price|persist"
  "F.2-nesting|process"
  "F.3-string-fn|setup|process|cleanup"
  "F.4-closure|filterItems|isValid"
  "F.5-param-count|sendEmail"
  "F.6-srp|login|logMetrics|sendWelcomeEmail"
  "T.1-type-anno|UserService|findById|save"
  "T.2-as-any|parseConfig|process"
  "T.3-extends|PgUserRepo|UserService"
  "T.4-generic|Repository"
  "T.5-deep-type|createOrder|Order"
  "T.6-enum-union|Status|Pending|Active|Archived"
  "T.7-di-types|UserService|findById"
  "CP.1-string-cb|setup|cleanup"
  "CP.2-svc-locator|UserService|getUser"
  "CP.3-dynamic-dispatch|CommandHandler|execute"
  "CP.4-deep-inherit|UserService|UserService1|UserService4"
  "CP.5-framework|handle|/orders|app.get"
  "CP.6-middleware|handle|app.get"
  "CP.7-state-machine|Order|status|transitionTo"
  "CP.8-error-prop|fetchUser|NotFoundError"
  "CP.9-magic-map|execute|CommandHandler|create|update|cancel"
  "CB.1-fieldChannel|callees:fire|callees:trigger|refresh"
  "CB.2-closureCollection|callees:process|callees:run"
  "CB.3-eventEmitter|callees:emit"
  "CB.4-reactRender|callees:increment"
  "CB.5-qualifiedPartial|callers:create"
)

# 多语言 fixture 覆盖：每条规则 + lang 后缀（py=Python, java=Java）
# 只在 fixture 目录里有对应文件时才跑
declare -a lang_tests=(
  "CP.1-string-cb|py|callers:cleanup"
  "CP.1-string-cb|java|callers:cleanup"
  "CP.2-svc-locator|py|callers:query"
  "CP.2-svc-locator|java|callers:query"
  "CP.3-dynamic-dispatch|py|callers:create"
  "CP.3-dynamic-dispatch|java|callers:create"
  "CP.9-magic-map|py|callers:create"
  "CP.9-magic-map|java|callers:create"
  "N.3-short-id|py|process_user_registration|validate_email_address"
  "N.3-short-id|java|processUserRegistration|validateEmailAddress"
)

# CB.5 uses good2.ts (namespace version) instead of default good.ts
good_file_for() {
  case "$1" in
    CB.5-qualifiedPartial) echo "$1/good2.ts" ;;
    *) echo "$1/good.ts" ;;
  esac
}

# 多语言版本：bad.<lang> / good.<lang> 文件
lang_bad_for() {
  echo "$1/bad.$2"
}
lang_good_for() {
  echo "$1/good.$2"
}

mkdir -p results

# --- TS 主流程 ---
for entry in "${tests[@]}"; do
  IFS='|' read -ra parts <<< "$entry"
  rule="${parts[0]}"
  if [ -n "$RULE_FILTER" ] && [[ "$rule" != *"$RULE_FILTER"* ]]; then
    continue
  fi
  queries=("${parts[@]:1}")
  query_args=""
  for q in "${queries[@]}"; do
    query_args="$query_args \"$q\""
  done
  echo "=== Testing $rule ===" | tee "results/${rule}.log"
  eval "node test-rule.mjs $rule $rule/bad.ts $(good_file_for $rule) $query_args" >> "results/${rule}.log" 2>&1
  echo "" | tee -a "results/${rule}.log"
done

# --- 多语言覆盖（按 LANG 环境变量过滤，空=全部）---
for entry in "${lang_tests[@]}"; do
  IFS='|' read -ra parts <<< "$entry"
  rule="${parts[0]}"
  lang="${parts[1]}"
  if [ -n "$LANG" ] && [ "$LANG" != "$lang" ]; then
    continue
  fi
  if [ -n "$RULE_FILTER" ] && [[ "$rule" != *"$RULE_FILTER"* ]]; then
    continue
  fi
  bad_file="$(lang_bad_for "$rule" "$lang")"
  good_file="$(lang_good_for "$rule" "$lang")"
  if [ ! -f "$bad_file" ] || [ ! -f "$good_file" ]; then
    continue
  fi
  queries=("${parts[@]:2}")
  query_args=""
  for q in "${queries[@]}"; do
    query_args="$query_args \"$q\""
  done
  echo "=== Testing $rule ($lang) ===" | tee "results/${rule}.${lang}.log"
  eval "node test-rule.mjs $rule $bad_file $good_file $query_args --lang=$lang" >> "results/${rule}.${lang}.log" 2>&1
  echo "" | tee -a "results/${rule}.${lang}.log"
done

echo "Done. Results in results/"
