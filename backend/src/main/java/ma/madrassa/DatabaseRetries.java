package ma.madrassa;

import java.sql.SQLException;
import org.aopalliance.intercept.MethodInterceptor;
import org.springframework.aop.Advisor;
import org.springframework.aop.ProxyMethodInvocation;
import org.springframework.aop.support.DefaultPointcutAdvisor;
import org.springframework.aop.support.annotation.AnnotationMatchingPointcut;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.transaction.annotation.Transactional;

/** SQL Server rolls back a deadlock victim completely (1205). Retry outside
 * Spring's transaction interceptor so each attempt starts a fresh transaction.
 * Do not retry validation, authorization, uniqueness or business conflicts. */
@Configuration
public class DatabaseRetries {
    @Bean Advisor deadlockRetry() {
        MethodInterceptor retry=invocation->{
            for(int attempt=0;;attempt++) {
                try { return ((ProxyMethodInvocation)invocation).invocableClone().proceed(); }
                catch(Throwable error) {
                    if(!deadlock(error) || attempt>=2) throw error;
                    Thread.sleep(25L*(attempt+1));
                }
            }
        };
        var advisor=new DefaultPointcutAdvisor(new AnnotationMatchingPointcut(null,Transactional.class),retry);
        advisor.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return advisor;
    }
    private static boolean deadlock(Throwable error) {
        for(Throwable cause=error;cause!=null;cause=cause.getCause())
            if(cause instanceof SQLException sql && sql.getErrorCode()==1205) return true;
        return false;
    }
}
