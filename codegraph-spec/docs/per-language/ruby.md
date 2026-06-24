# Ruby 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Ruby 特有。
> 适用：Ruby 3.x + Rails / Sinatra / Hanami / Sidekiq。

---

## RB.1 RBS / Sorbet 显式类型

| ❌ 错 | ✅ 对 |
|---|---|
| `def find_by_id(repository, user_id); end` | `sig { params(repository: UserRepository, user_id: String).returns(T.nilable(User)) }; def find_by_id(repository, user_id); end` |
| `send(:method_name, *args)` | 直接 `method_name(args)` |

RBS/Sorbet 给 codegraph 提供 `signature` 字段；动态 `send(:method)` 是字符串 callback。

```ruby
# Sorbet 风格
class UserService
  extend T::Sig

  sig { params(repository: UserRepository, user_id: String).returns(T.nilable(User)) }
  def find_by_id(repository, user_id)
    repository.find_by_id(user_id)
  end
end
```

---

## RB.2 Rails Controller 用具名方法

| ❌ 错 | ✅ 对 |
|---|---|
| `get '/orders/:id', to: ->(req) { ... }`（lambda 路由） | `class OrdersController; def show; end; end` + `resources :orders` |

```ruby
class OrdersController < ApplicationController
  def show
    @order = OrderService.new(current_user).find_by_id(params[:id])
    render json: @order
  end

  def create
    @order = OrderService.new(current_user).create(order_params)
    render json: @order, status: :created
  end
end
```

Lambda 路由切断调用追踪。

---

## RB.3 避免 `method_missing` / `define_method`

| ❌ 错 | ✅ 对 |
|---|---|
| `def method_missing(name, *args); state = name.to_s.chomp('?'); @state == state if STATES.include?(state); end` | `def pending? = state == 'pending'; def paid? = state == 'paid'; ...` |
| `define_method("foo") { ... }` | 显式 `def foo; end` |

`method_missing` 完全不可见，搜 `name:pending?` 找不到。

```ruby
class Order
  STATES = %w[pending paid shipped cancelled].freeze

  def pending? = state == 'pending'
  def paid?    = state == 'paid'
  def shipped? = state == 'shipped'
  def cancellable? = pending? || paid?
end
```

---

## RB.4 Service Object 用具名 class，不用 `module_function`

| ❌ 错 | ✅ 对 |
|---|---|
| `module OrderHelpers; module_function; def create_order(user); end; end` | `class OrderService; def call; end; end` |

```ruby
# app/services/order_service.rb
class OrderService
  def initialize(user)
    @user = user
  end

  def call
    validate_items!
    calculate_total
    create_order
    send_confirmation
  end

  private

  def validate_items!
    raise InvalidOrder, 'empty items' if @user.cart.items.empty?
  end

  def calculate_total
    @total = @user.cart.items.sum(&:price)
  end

  def create_order
    @order = Order.create!(user: @user, total: @total)
  end

  def send_confirmation
    OrderMailer.confirmation(@order).deliver_later
  end
end
```

---

## RB.5 Active Record 关联显式声明

| ❌ 错 | ✅ 对 |
|---|---|
| `ActiveRecord::Base.connection.execute("SELECT * FROM orders WHERE user_id = #{user_id}")` | `class Order; belongs_to :user; has_many :items; end` |
| `User.reflect_on_all_associations.each { \|a\| ... }` | `user.orders.where(status: 'pending')`（用关联） |

```ruby
class Order < ApplicationRecord
  belongs_to :user
  has_many :items, class_name: 'OrderItem', dependent: :destroy

  validates :total, numericality: { greater_than: 0 }
  validates :user_id, presence: true
end

class User < ApplicationRecord
  has_many :orders, dependent: :destroy
  has_one :profile, dependent: :destroy
end
```

---

## RB.6 路由用 `resources` / `namespace`

| ❌ 错 | ✅ 对 |
|---|---|
| `match '/admin/orders/:id/:action', to: 'admin/orders#:action', via: :all` | `namespace :admin do; resources :orders; end` |

```ruby
# config/routes.rb
Rails.application.routes.draw do
  namespace :admin do
    resources :orders, only: [:index, :show] do
      member do
        post :refund
        post :cancel
      end
    end
  end

  resources :orders do
    resources :items, only: [:create, :destroy]
  end
end
```

`namespace` 让 qualified_name 带 `Admin::OrdersController`，便于权限审计。

---

## RB.7 异步任务用 ActiveJob

| ❌ 错 | ✅ 对 |
|---|---|
| `Sidekiq::Client.push('class' => 'OrderConfirmationJob', 'args' => [order_id])` | `class OrderConfirmationJob < ApplicationJob; def perform(order_id); end; end` + `perform_later(order.id)` |

```ruby
# app/jobs/order_confirmation_job.rb
class OrderConfirmationJob < ApplicationJob
  queue_as :default

  def perform(order_id)
    order = Order.find(order_id)
    OrderMailer.confirmation(order).deliver_now
  end
end

# 调用
OrderConfirmationJob.perform_later(order.id)
```

`Sidekiq::Client.push` 字符串 class 名不可见。

---

## RB.8 自定义异常类

| ❌ 错 | ✅ 对 |
|---|---|
| `raise "Order #{id} not found"`（字符串） | `class OrderNotFoundError < StandardError; end` + `raise OrderNotFoundError.new(id)` |

```ruby
class OrderNotFoundError < StandardError
  attr_reader :order_id
  def initialize(order_id)
    @order_id = order_id
    super("Order #{order_id} not found")
  end
end
```

---

## RB.9 字符串插值不用 `eval`

| ❌ 错 | ✅ 对 |
|---|---|
| `eval("@order.#{field}")` | `"Order ##{id} created"`（Ruby 风格插值） |
| `binding.eval(formula)` | 直接表达式 |

```ruby
class OrderConfirmationMailer < ApplicationMailer
  def confirmation(order)
    @order = order
    mail(to: @order.user.email, subject: "Order ##{@order.id} confirmed")
  end
end
```

`eval` 完全不可见，且有注入风险。

---

## RB.10 RSpec 用静态 `describe` 块

| ❌ 错 | ✅ 对 |
|---|---|
| `%w[Order User Payment].each { \|m\| RSpec.describe "#{m}Service" do ... end }` | `RSpec.describe OrderService do ... end` |

```ruby
# spec/services/order_service_spec.rb
require 'rails_helper'

RSpec.describe OrderService do
  describe '#call' do
    context 'when order is valid' do
      it 'creates the order' do ... end
    end

    context 'when cart is empty' do
      it 'raises InvalidOrder' do ... end
    end
  end
end
```

静态 describe 块让 codegraph 把测试类索引为可搜索节点。

---

## 常见问题

**Q: `attr_reader` / `attr_accessor` 影响搜索？**
A: 不影响；属性识别为 `kind:property` 节点。

**Q: 块（block）参数怎么索引？**
A: 块是 `yield` / `&block` 参数，签名不带块内方法；用命名方法替代 `do...end` 块。

**Q: `Comparable` / `Enumerable` mixin？**
A: codegraph 把 mixin 识别为 `kind:module` 节点；通过 `include` 建 `includes` 边。

**Q: `private` / `protected` 可见性？**
A: 进 `visibility` 字段；`codegraph search "private:true"` 过滤。
